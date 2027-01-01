import Foundation
import CoreBluetooth
import Network

struct DoctorError: LocalizedError {
    let message: String
    init(_ message: String) { self.message = message }
    var errorDescription: String? { message }
}

typealias Completion = (Result<String,Error>) -> Void

// The main queue owns all radio state. Only one ELM prompt can be outstanding.
final class ELM: NSObject, CBCentralManagerDelegate, CBPeripheralDelegate {
    private var central: CBCentralManager?
    private var peripherals = [UUID:CBPeripheral]()
    private var names = [UUID:String]()
    private var scanReply: Completion?
    private var scanning = false
    private var scanTimeout: DispatchWorkItem?
    private var peripheral: CBPeripheral?
    private var writer: CBCharacteristic?
    private var reader: CBCharacteristic?
    private var pendingService = 0
    private var wifi: NWConnection?
    private var pending: Completion?
    private var timeout: DispatchWorkItem?
    private var incoming = Data()
    private var queuedWrite: Data?
    private var ready = false
    private var requestNumber = 0
    var lost: (() -> Void)?

    private static let uart = [
        ["FFF0","FFF2","FFF1"], ["FFE0","FFE2","FFE1"], ["FFE0","FFE1","FFE1"],
        ["6E400001-B5A3-F393-E0A9-E50E24DCCA9E","6E400002-B5A3-F393-E0A9-E50E24DCCA9E","6E400003-B5A3-F393-E0A9-E50E24DCCA9E"]
    ].map { $0.map { CBUUID(string:$0) } }

    func scan(_ command: String, reply: @escaping Completion) {
        endScan()
        if command == "stop" { reply(.success("[]")); return }
        guard command == "ble", !ready, pending == nil else {
            reply(.failure(DoctorError("Επίλεξε ELM327 BLE ή Wi-Fi.")));return
        }
        peripherals.removeAll()
        names.removeAll()
        scanReply = reply
        let waitForRadio = DispatchWorkItem { [weak self] in
            self?.endScan(error:"Δεν ολοκληρώθηκε η ενεργοποίηση του Bluetooth. Έλεγξε τις άδειες και δοκίμασε ξανά.")
        }
        scanTimeout = waitForRadio
        DispatchQueue.main.asyncAfter(deadline:.now()+20,execute:waitForRadio)
        if central == nil { central = CBCentralManager(delegate:self, queue:.main) }
        if let c = central { centralManagerDidUpdateState(c) }
    }
    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        switch central.state {
        case .poweredOn:
            guard scanReply != nil, !scanning else { return }
            scanning = true
            // Some ELM devices omit UART UUIDs from the advertisement.
            central.scanForPeripherals(withServices:nil, options:[CBCentralManagerScanOptionAllowDuplicatesKey:false])
            let deadline = DispatchWorkItem { [weak self] in self?.endScan() }
            scanTimeout?.cancel()
            scanTimeout = deadline
            DispatchQueue.main.asyncAfter(deadline:.now()+6,execute:deadline)
        case .unknown,.resetting:
            if peripheral != nil { fail("Η σύνδεση BLE επαναφέρεται.") }
        default:
            let reason = central.state == .unauthorized ? "Επίτρεψε τη χρήση Bluetooth από τις Ρυθμίσεις." : "Το Bluetooth δεν είναι διαθέσιμο. Έλεγξε τις Ρυθμίσεις."
            endScan(error:reason)
            if peripheral != nil { fail(reason) }
        }
    }
    private func endScan(error: String? = nil) {
        scanTimeout?.cancel();scanTimeout = nil
        if scanning { central?.stopScan(); scanning = false }
        guard let done = scanReply else { return }
        scanReply = nil
        if let error = error { done(.failure(DoctorError(error)));return }
        let rows = names.map { ["name":$0.value,"address":$0.key.uuidString] }
        let data = (try? JSONSerialization.data(withJSONObject:rows)) ?? Data("[]".utf8)
        done(.success(String(decoding:data,as:UTF8.self)))
    }
    func centralManager(_ central: CBCentralManager, didDiscover p: CBPeripheral,
                        advertisementData a: [String:Any], rssi RSSI: NSNumber) {
        guard scanning,(a[CBAdvertisementDataIsConnectable] as? NSNumber)?.boolValue != false else { return }
        let name = (a[CBAdvertisementDataLocalNameKey] as? String) ?? p.name ?? ""
        let advertised = (a[CBAdvertisementDataServiceUUIDsKey] as? [CBUUID]) ?? []
        guard !name.isEmpty || Self.uart.contains(where:{advertised.contains($0[0])}) else { return }
        peripherals[p.identifier] = p
        names[p.identifier] = name.isEmpty ? "ELM327 BLE" : String(name.prefix(72))
    }
    private func expect(_ seconds: Double, reply: @escaping Completion) {
        pending = reply
        requestNumber += 1
        let n = requestNumber
        let timer = DispatchWorkItem { [weak self] in
            guard let self = self,self.requestNumber == n,self.pending != nil else { return }
            self.fail("Έληξε ο χρόνος απόκρισης του ELM327. Έλεγξε την τροφοδοσία και τις άδειες σύνδεσης.")
        }
        timeout = timer
        DispatchQueue.main.asyncAfter(deadline:.now()+seconds,execute:timer)
    }
    private func finish(_ result: Result<String,Error>) {
        timeout?.cancel(); timeout = nil
        let callback = pending; pending = nil
        callback?(result)
    }
    private func opened() {
        guard !ready,pending != nil else { return }
        ready = true
        finish(.success("OK"))
    }
    func open(_ endpoint: String, reply: @escaping Completion) {
        guard !ready, pending == nil else { reply(.failure(DoctorError("Υπάρχει ενεργή σύνδεση.")));return }
        endScan()
        let parts = endpoint.components(separatedBy:"|")
        if parts.count == 3,parts[0] == "wifi",
           let ip = IPv4Address(parts[1]),Self.local(ip),
           let number = UInt16(parts[2]),number > 0,let port = NWEndpoint.Port(rawValue:number) {
            let parameters = NWParameters.tcp
            parameters.requiredInterfaceType = .wifi
            let link = NWConnection(host:.ipv4(ip),port:port,using:parameters)
            wifi = link
            expect(20,reply:reply)
            link.stateUpdateHandler = { [weak self,weak link] status in
                guard let self = self,let link = link,self.wifi === link else { return }
                switch status {
                case .ready: self.opened();self.listen(link)
                case .failed(_),.cancelled:self.fail("Δεν υπάρχει σύνδεση Wi-Fi με τον ELM327. Έλεγξε IP, θύρα και πρόσβαση στο τοπικό δίκτυο.")
                default:break
                }
            }
            link.start(queue:.main)
        } else if parts.count == 2,parts[0] == "ble",let id = UUID(uuidString:parts[1]),
                  let p = peripherals[id],let c = central,c.state == .poweredOn {
            peripheral = p; p.delegate = self
            expect(18,reply:reply)
            c.connect(p,options:nil)
        } else { reply(.failure(DoctorError("Μη έγκυρος προορισμός. Κάνε νέα αναζήτηση."))) }
    }
    static func local(_ ip: IPv4Address) -> Bool {
        let v = [UInt8](ip.rawValue)
        return v.count == 4 && v[3] != 0 && v[3] != 255 &&
            (v[0] == 10 || (v[0] == 192 && v[1] == 168) ||
             (v[0] == 172 && (16...31).contains(v[1])) || (v[0] == 169 && v[1] == 254))
    }
    private func listen(_ link: NWConnection) {
        link.receive(minimumIncompleteLength:1,maximumLength:8192) { [weak self,weak link] bytes,_,end,error in
            guard let self = self,let link = link,self.wifi === link else { return }
            if let bytes = bytes { self.ingest(bytes) }
            if end || error != nil { self.fail("Ο αντάπτορας Wi-Fi αποσυνδέθηκε.") }
            else if self.wifi === link { self.listen(link) }
        }
    }
    func centralManager(_ central: CBCentralManager,didConnect p: CBPeripheral) {
        guard p === peripheral else { return }
        p.discoverServices(Array(Set(Self.uart.map{$0[0]})))
    }
    func centralManager(_ central: CBCentralManager,didFailToConnect p: CBPeripheral,error: Error?) {
        if p === peripheral { fail("Η σύνδεση BLE απέτυχε.") }
    }
    func centralManager(_ central: CBCentralManager,didDisconnectPeripheral p: CBPeripheral,error: Error?) {
        if p === peripheral { fail("Ο αντάπτορας BLE αποσυνδέθηκε.") }
    }
    func peripheral(_ p: CBPeripheral,didDiscoverServices error: Error?) {
        guard p === peripheral else { return }
        guard error == nil,let services = p.services,!services.isEmpty else { fail("Δεν βρέθηκε συμβατή υπηρεσία ELM327 BLE.");return }
        pendingService = services.count
        for service in services { p.discoverCharacteristics(nil,for:service) }
    }
    func peripheral(_ p: CBPeripheral,didDiscoverCharacteristicsFor service: CBService,error: Error?) {
        guard p === peripheral else { return }
        pendingService -= 1
        guard pendingService == 0 else { return }
        for ids in Self.uart {
            guard let chars = p.services?.first(where:{$0.uuid == ids[0]})?.characteristics,
                  let tx = chars.first(where:{$0.uuid == ids[1]}),let rx = chars.first(where:{$0.uuid == ids[2]}),
                  tx.properties.contains(.write) || tx.properties.contains(.writeWithoutResponse),
                  rx.properties.contains(.notify) || rx.properties.contains(.indicate) else { continue }
            writer = tx;reader = rx
            p.setNotifyValue(true,for:rx)
            return
        }
        fail("Ο αντάπτορας δεν διαθέτει συμβατό κανάλι ELM327 BLE.")
    }
    func peripheral(_ p: CBPeripheral,didUpdateNotificationStateFor ch: CBCharacteristic,error: Error?) {
        guard p === peripheral,ch === reader else { return }
        if error == nil && ch.isNotifying { opened() } else { fail("Δεν ενεργοποιήθηκε η λήψη BLE.") }
    }
    func peripheral(_ p: CBPeripheral,didUpdateValueFor ch: CBCharacteristic,error: Error?) {
        guard p === peripheral,ch === reader else { return }
        guard error == nil,let bytes = ch.value else { fail("Σφάλμα λήψης BLE.");return }
        ingest(bytes)
    }
    func peripheral(_ p: CBPeripheral,didWriteValueFor ch: CBCharacteristic,error: Error?) {
        if p === peripheral && ch === writer && error != nil { fail("Σφάλμα αποστολής BLE.") }
    }
    func peripheralIsReady(toSendWriteWithoutResponse p: CBPeripheral) {
        guard p === peripheral,let bytes = queuedWrite,let tx = writer,p.canSendWriteWithoutResponse else { return }
        queuedWrite = nil;p.writeValue(bytes,for:tx,type:.withoutResponse)
    }
    func exchange(_ cmd: String,reply: @escaping Completion) {
        guard ready,pending == nil else { reply(.failure(DoctorError("Ο ELM327 δεν είναι διαθέσιμος.")));return }
        incoming.removeAll(keepingCapacity:true)
        expect(["ATZ","0100","ATFI"].contains(cmd) ? 16 : 8,reply:reply)
        let bytes = Data((cmd+"\r").utf8)
        if let link = wifi {
            link.send(content:bytes,completion:.contentProcessed { [weak self,weak link] error in
                guard let self = self,let link = link,self.wifi === link,error != nil else { return }
                self.fail("Σφάλμα αποστολής Wi-Fi.")
            })
        } else if let p = peripheral,let tx = writer {
            let kind: CBCharacteristicWriteType = tx.properties.contains(.write) ? .withResponse : .withoutResponse
            guard bytes.count <= p.maximumWriteValueLength(for:kind) else { fail("Υπέρβαση μεγέθους BLE.");return }
            if kind == .withoutResponse && !p.canSendWriteWithoutResponse { queuedWrite = bytes }
            else { p.writeValue(bytes,for:tx,type:kind) }
        } else { fail("Χάθηκε η σύνδεση.") }
    }
    private func ingest(_ bytes: Data) {
        guard ready,pending != nil,queuedWrite == nil else { return }
        guard incoming.count+bytes.count <= 65536 else { fail("Υπερβολικά μεγάλη απάντηση ELM327.");return }
        incoming.append(bytes)
        guard let prompt = incoming.firstIndex(of:62) else { return }
        guard incoming.dropFirst(prompt+1).allSatisfy({[0,10,13,32].contains($0)}) else {
            fail("Ασυνεπής απάντηση ELM327.");return
        }
        let text = String(decoding:incoming.prefix(upTo:prompt),as:UTF8.self)
        incoming.removeAll(keepingCapacity:true)
        finish(.success(text.trimmingCharacters(in:.whitespacesAndNewlines)))
    }
    private func fail(_ message: String) {
        let notify = ready
        close(reason:message)
        if notify { lost?() }
    }
    func close(reason: String = "Διακοπή σύνδεσης.") {
        ready = false;queuedWrite = nil;incoming.removeAll()
        wifi?.stateUpdateHandler = nil;wifi?.cancel();wifi = nil
        if let p = peripheral { p.delegate = nil;central?.cancelPeripheralConnection(p) }
        peripheral = nil;writer = nil;reader = nil
        endScan()
        finish(.failure(DoctorError(reason)))
    }
}

import Foundation

final class Catalog {
    private let data: Data?
    private let allowed: Set<String>
    init() {
        let bundle = Bundle.main
        data = bundle.url(forResource:"parameters",withExtension:"pack").flatMap { try? Data(contentsOf:$0,options:.mappedIfSafe) }
        let rules = bundle.url(forResource:"allowed",withExtension:"txt").flatMap { try? String(contentsOf:$0,encoding:.utf8) } ?? ""
        allowed = Set(rules.components(separatedBy:"\n").filter { !$0.isEmpty })
    }
    func permits(_ c: String) -> Bool {
        guard c.utf8.count <= 16,!c.isEmpty,c.utf8.allSatisfy({ (48...57).contains($0) || (65...90).contains($0) }) else { return false }
        if allowed.contains(c) { return true }
        return c.range(of:"^1904[0-9A-F]{6}FF$",options:.regularExpression) != nil
    }
    func read(_ index: Int) throws -> String {
        guard let data = data, (0..<20000).contains(index) else { throw DoctorError("Η βάση μετρήσεων δεν είναι διαθέσιμη.") }
        return try data.withUnsafeBytes { (bytes:UnsafeRawBufferPointer) -> String in
            var count = 0
            guard let pointer = dc_block(bytes.bindMemory(to:UInt8.self).baseAddress,bytes.count,Int32(index),&count) else { throw DoctorError("Μη έγκυρη εγγραφή καταλόγου.") }
            defer { free(pointer) }
            guard let text = String(bytes:UnsafeBufferPointer(start:pointer,count:count),encoding:.utf8) else { throw DoctorError("Σφάλμα ανάγνωσης καταλόγου.") }
            return text
        }
    }
}

// One atomic local record per session. A VIN is never sent over the network
// except when the adapter itself answers a VIN request.
final class History {
    private let fm = FileManager.default
    private let dir: URL
    init() {
        dir = FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0].appendingPathComponent("Doctor",isDirectory:true)
        try? fm.createDirectory(at:dir,withIntermediateDirectories:true)
        var folder = dir
        var policy = URLResourceValues()
        policy.isExcludedFromBackup = true
        try? folder.setResourceValues(policy)
    }
    private func read(_ url: URL) throws -> [String:String] {
        try JSONDecoder().decode([String:String].self,from:Data(contentsOf:url))
    }
    func perform(_ body: String) throws -> String {
        let fields = try JSONDecoder().decode([String].self,from:Data(body.utf8))
        guard let action = fields.first else { return "" }
        if action == "list" {
            let files = try fm.contentsOfDirectory(at:dir,includingPropertiesForKeys:nil).filter{$0.pathExtension == "json"}
            let summaries = files.compactMap { file -> String? in
                guard let row = try? read(file) else { return nil }
                return row["summary"]
            }
            return "[" + summaries.joined(separator:",") + "]"
        }
        guard fields.count>=2, fields[1].range(of:"^(?:[A-HJ-NPR-Z0-9]{17}|NO_VIN)/[0-9_-]{20,64}$",options:.regularExpression) != nil else { return "" }
        let id = fields[1]
        let file = dir.appendingPathComponent(id.replacingOccurrences(of:"/",with:"_")+".json")
        switch action {
        case "put":
            guard fields.count==4 else { return "" }
            for json in fields.suffix(2) {
                guard let object = try JSONSerialization.jsonObject(with:Data(json.utf8)) as? [String:Any],
                      object["savedKey"] as? String == id else { return "" }
            }
            let content = try JSONEncoder().encode(["record":fields[2],"summary":fields[3]])
            try content.write(to:file,options:[.atomic,.completeFileProtection])
            return "OK"
        case "get": return try read(file)["record"] ?? ""
        case "delete": try fm.removeItem(at:file);return "OK"
        default:return ""
        }
    }
}

package gr.k9k.diagnostics;

import android.app.Activity;
import android.bluetooth.*;
import android.bluetooth.le.*;
import android.content.Context;
import android.net.*;
import android.os.*;
import java.io.IOException;
import java.net.*;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.json.*;

/** Foreground device picker. Device addresses must come from this scan or Android bonds. */
final class ElmDevices {
    interface Reply {void send(int id,boolean ok,String text);}
    private final Activity activity;
    private final Reply reply;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private final Map<String,BluetoothDevice> found=new ConcurrentHashMap<>();
    private final Map<String,String> names=new HashMap<>();
    private ScanCallback scan;
    private BluetoothLeScanner scanner;
    private int scanId;
    private int pending;
    private String requested;
    private static final String CONNECT="android.permission.BLUETOOTH_CONNECT",
        SCAN="android.permission.BLUETOOTH_SCAN",LOCATION="android.permission.ACCESS_FINE_LOCATION";
    private static final UUID SPP=UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    ElmDevices(Activity a,Reply r){activity=a;reply=r;}
    private BluetoothAdapter adapter()throws IOException{
        BluetoothManager m=activity.getSystemService(BluetoothManager.class);
        BluetoothAdapter a=m==null?null:m.getAdapter();
        if(a==null)throw new IOException("Η συσκευή δεν διαθέτει Bluetooth.");
        if(!a.isEnabled())throw new IOException("Ενεργοποίησε το Bluetooth από τις ρυθμίσεις του κινητού.");
        return a;
    }
    void request(int id,String mode){
        if("stop".equals(mode)){stop();reply.send(id,true,"");return;}
        if(pending!=0){reply.send(id,false,"Ολοκλήρωσε πρώτα την επιλογή άδειας.");return;}
        stop();
        boolean ble="ble".equals(mode);
        String[] permissions=Build.VERSION.SDK_INT>=31?
            (ble?new String[]{CONNECT,SCAN}:new String[]{CONNECT}):
            (ble?new String[]{LOCATION}:new String[0]);
        for(String p:permissions)if(activity.checkSelfPermission(p)!=0){
            pending=id;requested=mode;activity.requestPermissions(permissions,9);return;
        }
        list(id,ble);
    }
    void permissionResult(int[] grants){
        if(pending==0)return;
        int id=pending;pending=0;
        boolean granted=grants.length>0;
        for(int grant:grants)if(grant!=0)granted=false;
        if(granted)list(id,"ble".equals(requested));
        else reply.send(id,false,Build.VERSION.SDK_INT>=31?
            "Δώσε άδεια «Κοντινές συσκευές» για Bluetooth.":
            "Η αναζήτηση BLE χρειάζεται άδεια τοποθεσίας σε αυτή την έκδοση Android.");
    }
    void stop(){
        if(pending!=0){reply.send(pending,false,"Ακυρώθηκε η αναζήτηση.");pending=0;}
        if(scan!=null)finish(scan,"Η αναζήτηση διακόπηκε. Πάτησε «Νέα αναζήτηση».");
    }
    private void add(BluetoothDevice d,String name){
        String address=d.getAddress();
        found.put(address,d);
        if(name==null||name.isEmpty())name=d.getName();
        if(name!=null&&!name.isEmpty())names.put(address,name);
    }
    private void list(int id,boolean ble){
        found.clear();names.clear();
        try{
            BluetoothAdapter a=adapter();
            for(BluetoothDevice d:a.getBondedDevices()){
                if(ble?d.getType()==BluetoothDevice.DEVICE_TYPE_CLASSIC:d.getType()==BluetoothDevice.DEVICE_TYPE_LE)continue;
                add(d,null);
            }
            if(!ble){respond(id,"Bluetooth");return;}
            scanner=a.getBluetoothLeScanner();
            if(scanner==null)throw new IOException("Η αναζήτηση BLE δεν είναι διαθέσιμη.");
            scanId=id;
            ScanCallback token=new ScanCallback(){
                @Override public void onScanResult(int type,ScanResult result){
                    if(scan!=this)return;
                    try{
                        ScanRecord record=result.getScanRecord();
                        add(result.getDevice(),record==null?null:record.getDeviceName());
                    }catch(RuntimeException e){finish(this,"Έλεγξε την άδεια Bluetooth.");}
                }
                @Override public void onScanFailed(int code){
                    finish(this,"Δεν ξεκίνησε η αναζήτηση BLE. Περίμενε λίγο και δοκίμασε ξανά.");
                }
            };
            scan=token;
            scanner.startScan(token);
            ui.postDelayed(()->finish(token,null),5500);
        }catch(Exception e){
            String error=e instanceof IOException?e.getMessage():"Δεν υπάρχει πρόσβαση στις συσκευές Bluetooth.";
            if(scan!=null)finish(scan,error);else reply.send(id,false,error);
        }
    }
    private void finish(ScanCallback token,String error){
        if(token!=scan)return;
        scan=null;
        try{scanner.stopScan(token);}catch(RuntimeException ignored){}
        scanner=null;
        if(error!=null)reply.send(scanId,false,error);
        else respond(scanId,"BLE");
    }
    private void respond(int id,String label){
        try{
            JSONArray devices=new JSONArray();
            for(String address:found.keySet())devices.put(new JSONObject()
                .put("name",names.getOrDefault(address,label)).put("address",address));
            reply.send(id,true,devices.toString());
        }catch(JSONException e){reply.send(id,false,"Δεν διαβάστηκε η λίστα συσκευών.");}
    }
    ElmPort port(String address)throws IOException{
        if(address.startsWith("wifi|"))return new TcpElm(TcpElm.local(address),this::bindWifi);
        if(address.startsWith("ble|")){
            BluetoothDevice device=found.get(address.substring(4));
            if(device==null)throw new IOException("Κάνε νέα αναζήτηση BLE.");
            return new BleElm(activity.getApplicationContext(),device);
        }
        for(BluetoothDevice d:adapter().getBondedDevices())if(d.getAddress().equals(address)){
            BluetoothSocket s=d.createRfcommSocketToServiceRecord(SPP);
            return new StreamElm(){
                public boolean isConnected(){return s.isConnected();}
                public void close(){try{s.close();}catch(IOException ignored){}}
                public void connect()throws IOException{
                    try{s.connect();streams(s.getInputStream(),s.getOutputStream());}
                    catch(IOException e){throw new IOException("Αποτυχία σύνδεσης SPP. Έλεγξε τη σύζευξη και κλείσε άλλες εφαρμογές OBD.");}
                }
            };
        }
        throw new IOException("Κάνε πρώτα σύζευξη του ELM327 στις ρυθμίσεις Bluetooth.");
    }
    /** Bind only this socket. Mobile data may remain Android's default Internet path. */
    private void bindWifi(Socket socket,InetAddress host)throws IOException{
        ConnectivityManager manager=activity.getSystemService(ConnectivityManager.class);
        for(Network network:manager.getAllNetworks()){
            NetworkCapabilities caps=manager.getNetworkCapabilities(network);
            if(caps==null||!caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)||
                !caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_VPN))continue;
            LinkProperties properties=manager.getLinkProperties(network);
            if(properties==null)continue;
            for(LinkAddress link:properties.getLinkAddresses()){
                if(TcpElm.sameSubnet(link.getAddress(),link.getPrefixLength(),host)){
                    network.bindSocket(socket);return;
                }
            }
        }
        throw new IOException("Συνδέσου στο Wi-Fi του ELM327 και έλεγξε ότι η IP ανήκει στο ίδιο δίκτυο.");
    }
}

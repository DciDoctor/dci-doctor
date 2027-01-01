package gr.k9k.diagnostics;

import android.bluetooth.*;
import android.content.Context;
import android.os.Build;
import java.io.IOException;
import java.util.Arrays;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** One GATT session. Only the ELM worker waits. Android callbacks never block on a reply. */
final class BleElm extends BluetoothGattCallback implements ElmPort {
    private final BluetoothDevice device;
    private final Context context;
    private final BleUart.Inbox inbox=new BleUart.Inbox();
    private final CountDownLatch ready=new CountDownLatch(1);
    private volatile CountDownLatch sent;
    private volatile BluetoothGatt gatt;
    private volatile BluetoothGattCharacteristic tx,rx;
    private volatile boolean connected;
    private volatile String error;

    BleElm(Context context,BluetoothDevice device){this.context=context;this.device=device;}
    public boolean isConnected(){return connected&&error==null;}
    private void fail(String message){
        BluetoothGatt old;
        synchronized(this){
            if(error!=null)return;
            error=message;connected=false;old=gatt;gatt=null;
            ready.countDown();
            if(sent!=null)sent.countDown();
            inbox.close();
        }
        if(old!=null){
            try{old.disconnect();}catch(RuntimeException ignored){}
            try{old.close();}catch(RuntimeException ignored){}
        }
    }
    private void await(CountDownLatch latch,int seconds)throws IOException{
        try{
            if(!latch.await(seconds,TimeUnit.SECONDS))fail("Έληξε ο χρόνος αναμονής BLE. Έλεγξε τον αντάπτορα.");
        }catch(InterruptedException e){Thread.currentThread().interrupt();close();}
        if(error!=null)throw new IOException(error);
    }
    public void connect()throws IOException{
        synchronized(this){
            if(error!=null)throw new IOException(error);
            gatt=device.connectGatt(context,false,this,BluetoothDevice.TRANSPORT_LE);
            if(gatt==null)throw new IOException("Δεν ξεκίνησε η σύνδεση BLE.");
        }
        await(ready,25);
    }
    public int read()throws IOException{return inbox.read();}
    public void close(){fail("Η σύνδεση BLE έκλεισε.");}
    private synchronized boolean current(BluetoothGatt g){return error==null&&g==gatt;}
    @Override public void onConnectionStateChange(BluetoothGatt g,int status,int state){
        if(!current(g))return;
        if(status!=BluetoothGatt.GATT_SUCCESS||state==BluetoothProfile.STATE_DISCONNECTED){
            fail("Η σύνδεση BLE διακόπηκε. Κλείσε άλλες εφαρμογές OBD και δοκίμασε ξανά.");return;
        }
        if(state==BluetoothProfile.STATE_CONNECTED){
            try{if(g.discoverServices())return;}catch(RuntimeException ignored){}
            fail("Αποτυχία αναζήτησης υπηρεσιών BLE.");
        }
    }
    private static BluetoothGattCharacteristic find(BluetoothGatt g,java.util.UUID service,java.util.UUID id){
        BluetoothGattService s=g.getService(service);
        return s==null?null:s.getCharacteristic(id);
    }
    @Override public void onServicesDiscovered(BluetoothGatt g,int status){
        if(!current(g))return;
        if(status!=BluetoothGatt.GATT_SUCCESS){fail("Δεν διαβάστηκαν οι υπηρεσίες BLE.");return;}
        try{
            BleUart profile=BleUart.select((s,id)->{
                BluetoothGattCharacteristic c=find(g,s,id);
                return c==null?0:c.getProperties();
            });
            tx=find(g,profile.service,profile.tx);rx=find(g,profile.service,profile.rx);
            tx.setWriteType(profile.response?BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT:
                BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE);
            BluetoothGattDescriptor d=rx.getDescriptor(BleUart.CCCD);
            if(d!=null&&g.setCharacteristicNotification(rx,true)){
                byte[] mode=profile.indicate?BluetoothGattDescriptor.ENABLE_INDICATION_VALUE:
                    BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE;
                if(Build.VERSION.SDK_INT>=33?g.writeDescriptor(d,mode)==BluetoothGatt.GATT_SUCCESS:
                        d.setValue(mode)&&g.writeDescriptor(d))return;
            }
        }catch(IOException e){fail(e.getMessage());return;}
        catch(RuntimeException ignored){}
        fail("Δεν ενεργοποιήθηκε η λήψη απαντήσεων BLE.");
    }
    @Override public synchronized void onDescriptorWrite(BluetoothGatt g,BluetoothGattDescriptor d,int status){
        if(!current(g)||d.getCharacteristic()!=rx||!BleUart.CCCD.equals(d.getUuid()))return;
        if(status!=BluetoothGatt.GATT_SUCCESS){fail("Ο αντάπτορας δεν επέτρεψε τη λήψη BLE.");return;}
        connected=true;ready.countDown();
    }
    @Override public void onCharacteristicChanged(BluetoothGatt g,BluetoothGattCharacteristic c,byte[] value){
        if(current(g)&&c==rx&&!inbox.append(value))fail("Υπερχείλιση απάντησης BLE.");
    }
    @Override public void onCharacteristicChanged(BluetoothGatt g,BluetoothGattCharacteristic c){
        onCharacteristicChanged(g,c,c.getValue());
    }
    @Override public void onCharacteristicWrite(BluetoothGatt g,BluetoothGattCharacteristic c,int status){
        if(!current(g)||c!=tx)return;
        if(status!=BluetoothGatt.GATT_SUCCESS){fail("Ο αντάπτορας απέρριψε τη μεταφορά BLE.");return;}
        CountDownLatch latch=sent;
        if(latch!=null)latch.countDown();
    }
    public void write(byte[] command)throws IOException{
        // A 20-byte value fits even at the default ATT MTU.
        for(int p=0;p<command.length;p+=20){
            byte[] chunk=Arrays.copyOfRange(command,p,Math.min(p+20,command.length));
            CountDownLatch latch=new CountDownLatch(1);
            BluetoothGatt g;
            synchronized(this){
                if(!isConnected())throw new IOException("Δεν υπάρχει σύνδεση BLE.");
                sent=latch;g=gatt;
            }
            boolean accepted=Build.VERSION.SDK_INT>=33?
                g.writeCharacteristic(tx,chunk,tx.getWriteType())==BluetoothGatt.GATT_SUCCESS:
                tx.setValue(chunk)&&g.writeCharacteristic(tx);
            if(!accepted)throw new IOException("Δεν στάλθηκε η εντολή BLE.");
            await(latch,6);
        }
    }
}

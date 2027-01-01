package gr.k9k.diagnostics;

import java.io.IOException;
import java.util.UUID;

/** Only select known UART mappings and check the advertised direction.
 * Never write to an unrelated GATT characteristic. */
final class BleUart {
    interface Properties {int get(UUID service,UUID characteristic);}
    static final int NO_RESPONSE=4,WRITE=8,NOTIFY=16,INDICATE=32;
    static final UUID CCCD=id("2902");
    final UUID service,tx,rx;
    final boolean response,indicate;
    static UUID id(String shortId){
        return UUID.fromString(shortId.startsWith("6e40")?
            shortId+"-b5a3-f393-e0a9-e50e24dcca9e":
            "0000"+shortId+"-0000-1000-8000-00805f9b34fb");
    }
    private BleUart(UUID s,UUID t,UUID r,int write,int notify){
        service=s;tx=t;rx=r;
        response=(write&WRITE)!=0;indicate=(notify&NOTIFY)==0;
    }
    static BleUart select(Properties properties)throws IOException{
        // service / central writes to / central listens to
        String[][] mappings={{"fff0","fff2","fff1"},{"ffe0","ffe2","ffe1"},
          {"ffe0","ffe1","ffe1"},{"6e400001","6e400002","6e400003"}};
        for(String[] m:mappings){
            UUID s=id(m[0]),t=id(m[1]),r=id(m[2]);
            int write=properties.get(s,t),notify=properties.get(s,r);
            if((write&(WRITE|NO_RESPONSE))!=0&&(notify&(NOTIFY|INDICATE))!=0)
                return new BleUart(s,t,r,write,notify);
        }
        throw new IOException("Δεν βρέθηκε συμβατή υπηρεσία ELM327 BLE. Έλεγξε τον τύπο του αντάπτορα.");
    }

    /** Notification boundaries do not generally align with ELM prompts. */
    static final class Inbox {
        private final byte[] buffer=new byte[65536];
        private int head,size;
        private boolean closed;
        synchronized boolean append(byte[] bytes){
            if(closed)return false;
            if(bytes==null||bytes.length>buffer.length-size){close();return false;}
            for(byte b:bytes)buffer[(head+size++)%buffer.length]=b;
            notifyAll();return true;
        }
        synchronized void close(){closed=true;notifyAll();}
        synchronized int read()throws IOException{
            while(!closed&&size==0){
                try{wait();}
                catch(InterruptedException e){Thread.currentThread().interrupt();throw new IOException(e);}
            }
            if(closed)throw new IOException("Η σύνδεση BLE διακόπηκε.");
            int b=buffer[head]&255;
            head=(head+1)%buffer.length;size--;return b;
        }
    }
}

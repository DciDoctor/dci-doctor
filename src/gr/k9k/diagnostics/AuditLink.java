package gr.k9k.diagnostics;

import java.io.IOException;
import java.util.Locale;

/** Runs only on the existing SPP worker. An audit starts with a functional PID 00.
 * Keep the physical header between related commands, then return to ECM. */
final class AuditLink {
    private String route="";
    private boolean started;
    static String receiver(String tx,String cmd){
        if(!cmd.matches("[0-9A-F]{2,12}")||cmd.length()%2!=0)return null;
        if(tx.equals("7DF"))return cmd.equals("0100")?"*":null;
        if(tx.equals("752"))return cmd.equals("1902FF")?"772":null;
        return AuditAllow.rx(tx,cmd);
    }
    private static String compact(String s){return s.replaceAll("\\s","").toUpperCase(Locale.ROOT);}
    private static boolean at(ReadChannel.Link link,String cmd)throws IOException{
        String raw=compact(link.exchange(cmd));
        return raw.equals("OK")||raw.equals(cmd+"OK");
    }
    void end(ReadChannel.Link link)throws IOException{
        if(!started)return;
        started=false;route="";
        boolean flow=at(link,"ATFCSM0");
        boolean filter=at(link,"ATCRA")||at(link,"ATAR");
        boolean header=at(link,"ATSH7E0");
        if(!(flow&&filter&&header))throw new IOException("Δεν επιβεβαιώθηκε επαναφορά στον κινητήρα. Συνδέσου ξανά.");
    }
    String read(String data,ReadChannel.Link link,ReadChannel.Active active)throws IOException{
        if(data==null||!data.matches("[0-9A-F]{3}/[0-9A-F]{2,12}"))return "!BLOCK";
        String tx=data.substring(0,3),cmd=data.substring(4);
        String rx=receiver(tx,cmd);
        if(rx==null)return "!BLOCK";
        if(!active.ok())return "!PAUSE";
        if(tx.equals("7DF")){
            if(started)return "!BLOCK";
            if(!compact(link.exchange("ATDPN")).matches("A?[68]"))return "!PROTOCOL";
            started=true;
            if(!at(link,"ATH1")||!at(link,"ATCAF1")||!at(link,"ATCFC1")||!at(link,"ATFCSM0")||
                !(at(link,"ATCRA")||at(link,"ATAR"))||!at(link,"ATSH7DF"))return "!CONFIG";
            route=tx;
        }else if(!started)return "!BLOCK";
        else if(!route.equals(tx)){
            route="";
            if(!at(link,"ATSH"+tx)||!at(link,"ATCRA"+rx)||!at(link,"ATFCSH"+tx)||
               !at(link,"ATFCSD300005")||!at(link,"ATFCSM1"))return "!CONFIG";
            route=tx;
        }
        if(!active.ok())return "!PAUSE";
        return link.exchange(cmd);
    }
}

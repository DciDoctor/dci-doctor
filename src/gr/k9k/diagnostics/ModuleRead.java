package gr.k9k.diagnostics;
import java.io.IOException;
import java.util.Locale;

/** One named ECU transaction on the Bluetooth worker. No writes or fault clearing. */
final class ModuleRead {
    private final ReadChannel.Link link;
    private final ReadChannel.Active active;
    private final String tx,rx,plan,ident;
    private final StringBuilder trace=new StringBuilder();
    private boolean changed,filtered,manualFilter,flow,relaxed;
    private String protocol,end="";
    private ModuleRead(String route,ReadChannel.Link l,ReadChannel.Active a){
        String[] parts=route.split("/");
        tx=parts[0];rx=parts[1];plan=parts[2];link=l;active=a;
        ident=parts.length==4?IdentityPlans.lookup(route):"";
    }
    static String run(String route,ReadChannel.Link link,ReadChannel.Active active)throws IOException{
        if(IdentityPlans.lookup(route)==null||IdentityPlans.lookup(route).isEmpty())return "BLOCK";
        return new ModuleRead(route,link,active).transaction();
    }
    private static String compact(String reply){return reply.toUpperCase(Locale.ROOT).replaceAll("\\s","");}
    private boolean at(String c)throws IOException{
        String raw=compact(link.exchange(c));
        return raw.equals("OK")||raw.equals(c+"OK")||raw.equals("BUSINIT:OK");
    }
    private boolean has(String flag){return plan.contains(flag);}
    private String read(String c)throws IOException{
        if(!active.ok())return "";
        String raw=link.exchange(c).replace('\t',' ');
        trace.append('\t').append(c).append('\t').append(raw);
        return raw;
    }
    // Only the start of a payload from the intended ECU can acknowledge a service.
    private boolean positive(String reply,String service){
        for(String line:reply.split("[\\r\\n]+")){
            String s=compact(line);
            if(tx.length()==2){
                if(s.matches("[8-9A-B].F1"+rx+"[0-9A-F]+") && s.startsWith(service,s.startsWith("80")?8:6))return true;
            }else if(s.startsWith(rx)&&s.length()>rx.length()+2){
                String p=s.substring(rx.length());
                if(p.length()%2!=0||p.length()>16)continue;
                if(p.matches("0[1-7][A-F0-9]+")&&p.length()>=2+2*(p.charAt(1)-48)&&p.startsWith(service,2))return true;
                if(p.matches("1[0-9A-F]{15}")&&Integer.parseInt(p.substring(1,4),16)>7&&p.startsWith(service,4))return true;
            }
        }
        return false;
    }
    private boolean begin(String start,String positive,String close)throws IOException{
        String reply=read(start);
        if(positive(reply,positive)){
            end=close;return true;
        }
        return false;
    }
    private boolean prepareKwp()throws IOException{
        changed=true;
        return at("ATSP5")&&at("ATSH81"+tx+"F1")&&at("ATH1")&&at("ATAL")&&at("ATFI");
    }
    private String prepareCan()throws IOException{
        boolean ext=tx.length()==8;
        boolean low=protocol.equals("8")||protocol.equals("9");
        String target=ext?(low?"9":"7"):(low?"8":"6");
        if(!protocol.equals(target)){
            changed=true;
            if(!at("ATSP"+target))return "PROTOCOL";
        }
        if(!at("ATH1"))return "HEADER";
        if(ext&&!at("ATCP"+tx.substring(0,2)))return "HEADER";
        if(!at("ATSH"+(ext?tx.substring(2):tx)))return "HEADER";
        filtered=at("ATCRA"+rx);
        if(!filtered){
            manualFilter=true;
            if(!at("ATCM"+(ext?"1FFFFFFF":"7FF"))||!at("ATCF"+rx))return "FILTER";
        }
        flow=at("ATFCSH"+tx)&&at("ATFCSD300000")&&at("ATFCSM1");
        // Some adapters only support automatic flow control. Keep single-frame reads available.
        relaxed=at("ATST64");
        return "";
    }
    private void restore()throws IOException{
        boolean ok=true;
        if(!end.isEmpty())link.exchange(end);
        if(flow)ok=at("ATFCSM0");
        if(filtered||manualFilter)ok=(at("ATCRA")||at("ATAR"))&&ok;
        if(relaxed)ok=at("ATST00")&&ok;
        if(changed||tx.length()!=3||!protocol.matches("[68]")||!ok){
            // Reset the protocol, K-line header, CAN priority, filters and flow mode.
            ok=at("ATD")&&at("ATE0")&&at("ATL0")&&at("ATS1")&&at("ATSP"+protocol)&&at("ATH1");
        }
        if(protocol.matches("[68]"))ok=at("ATSH7E0")&&ok;
        if(!ok)throw new IOException("Δεν επιβεβαιώθηκε επαναφορά στον κινητήρα. Συνδέσου ξανά.");
    }
    interface DataSession {String run()throws IOException;}
    // Route and diagnostic session flags come only from the packaged catalog.
    static String withSignals(String route, ReadChannel.Link link, ReadChannel.Active active, DataSession body)throws IOException{
        ModuleRead m=new ModuleRead(route,link,active);
        if(!active.ok())return "PAUSE";
        m.protocol=compact(link.exchange("ATDPN")).replaceFirst("^A","");
        if(!m.protocol.matches("[3-9]"))return "PROTOCOL";
        try{
            if(m.tx.length()==2){
                if(!m.prepareKwp())return "KLINE";
            }else{
                String error=m.prepareCan();
                if(!error.isEmpty())return error;
            }
            boolean opened=m.has("U")&&m.begin("1003","5003",m.has("D")?"1001":"");
            if(!opened&&m.has("K"))opened=m.begin("10C0","50C0",m.has("E")?"1081":"");
            if(!active.ok())return "PAUSE";
            return body.run();
        }finally{m.restore();}
    }
    private String transaction()throws IOException{
        if(!active.ok())return "PAUSE";
        protocol=compact(link.exchange("ATDPN")).replaceFirst("^A","");
        if(!protocol.matches("[3-9]"))return "PROTOCOL";
        try{
            boolean kwp=tx.length()==2;
            if(kwp){
                if(!prepareKwp())return "KLINE";
            }else{
                String err=prepareCan();
                if(!err.isEmpty())return err;
            }
            // Never probe fault memory to decide whether an ECU is present.
            boolean opened=has("U")&&begin("1003","5003",has("D")?"1001":"");
            if(!opened&&has("K"))begin("10C0","50C0",has("E")?"1081":"");
            if(active.ok())readIdentity();
            return (!active.ok()?"PAUSE":kwp||flow?"READ":"AUTOFC")+trace;
        }finally{restore();}
    }
    // Identity requests are restricted to services present in the selected project's definitions.
    private void readIdentity()throws IOException{
        boolean hasVin=ident.contains("V")&&positive(read("22F190"),"62F190");
        if(!hasVin&&ident.contains("K"))read("2181");
        boolean found=false;
        if(ident.contains("U")&&positive(read("22F1A0"),"62F1A0")){
            found=positive(read("22F18A"),"62F18A")&&positive(read("22F194"),"62F194")&&positive(read("22F195"),"62F195");
        }
        if(!found&&ident.contains("L"))read("2180");
    }
}

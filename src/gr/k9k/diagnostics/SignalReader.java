package gr.k9k.diagnostics;

import java.io.*;
import java.util.*;
import java.util.zip.GZIPInputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;

/** Only fixed-length read-by-identifier requests are representable. All route and request
 * bytes come from the offline pack. Each small batch rechecks module identification. */
final class SignalReader {
    interface Source {InputStream open()throws IOException;}
    private final Source source;
    SignalReader(Source source){this.source=source;}
    private int routeId=-1,bookId=-1;
    private String[] route,commands;
    private String json;
    private Map<String,Integer> ids;
    private volatile long generation;
    long guard(){return generation;}
    synchronized void cancel(){generation++;}
    private static void skip(DataInputStream s,long n)throws IOException{
        while(n>0){long r=s.skip(n);if(r==0){if(s.read()<0)throw new EOFException();r=1;}n-=r;}
    }
    private static byte[] expand(DataInputStream in,int compressed,int exact)throws IOException{
        if(compressed<=0||compressed>4000000||exact<0||exact>16000000)throw new IOException();
        byte[] raw=new byte[compressed];in.readFully(raw);
        try(GZIPInputStream gz=new GZIPInputStream(new ByteArrayInputStream(raw),8192)){
            if(exact>0){
                byte[] result=new byte[exact];
                new DataInputStream(gz).readFully(result);
                if(gz.read()!=-1)throw new IOException();
                return result;
            }
            ByteArrayOutputStream text=new ByteArrayOutputStream();
            byte[] part=new byte[16384];
            for(int l;(l=gz.read(part))!=-1;){
                if(text.size()+l>16000000)throw new IOException();
                text.write(part,0,l);
            }
            return text.toByteArray();
        }
    }
    // K9KP0002 shares identical byte ranges between definitions. No ECU labels,
    // units or decoding decisions are inferred when reading the physical pages.
    private static byte[] assemble(DataInputStream in,int compressed,int gap)throws IOException{
        if(gap<0)throw new IOException();
        DataInputStream parts=new DataInputStream(new ByteArrayInputStream(expand(in,compressed,0)));
        int length=parts.readInt(),crc=parts.readInt(),pages=parts.readInt();
        if(length<=0||length>16000000||pages<=0||pages>10000)throw new IOException();
        byte[] result=new byte[length];
        skip(in,gap);
        int filled=0;long position=0;
        for(int p=0;p<pages;p++){
            int from=parts.readInt(),size=parts.readInt(),bytes=parts.readInt(),count=parts.readInt();
            if(from<position||bytes<=0||count<=0||count>parts.available()/12)throw new IOException();
            skip(in,from-position);
            byte[] page=expand(in,size,bytes);
            position=(long)from+size;
            for(int j=0;j<count;j++){
                int start=parts.readInt(),n=parts.readInt(),dest=parts.readInt();
                if(start<0||dest<0||n<=0||start>page.length-n||dest>length-n||filled>length-n)throw new IOException();
                System.arraycopy(page,start,result,dest,n);
                filled+=n;
            }
        }
        java.util.zip.CRC32 sum=new java.util.zip.CRC32();
        sum.update(result);
        if(filled!=length||parts.available()!=0||(int)sum.getValue()!=crc)throw new IOException();
        return result;
    }
    private String get(int index)throws IOException{
        if(index<0||index>=20000)throw new IOException();
        try(DataInputStream in=new DataInputStream(source.open())){
            long magic=in.readLong();
            boolean compact=magic==0x4b394b5030303032L;
            if(!compact&&magic!=0x4b394b5030303031L)throw new IOException();
            skip(in,8L*index);
            int off=in.readInt(),n=in.readInt();
            if(n==0||n>4000000||n< -4000000||off<(compact?160012:160008))throw new IOException();
            if(compact&&n<0){
                skip(in,(19999L-index)*8);
                int pageBase=in.readInt();
                if(pageBase<off||pageBase-off< -n)throw new IOException();
                skip(in,off-160012L);
                return new String(assemble(in,-n,pageBase-off+n),StandardCharsets.UTF_8);
            }
            skip(in,off-16L-index*8L);
            return new String(expand(in,n,0),StandardCharsets.UTF_8);
        }
    }
    private void route(int id)throws IOException{
        if(id==routeId)return;
        String[] parts=get(10000+id).split("\n");
        String[] head=parts[0].split("/",-1);
        if(head.length!=5||!head[0].matches("([0-9A-F]{2}|[0-7][0-9A-F]{2}|18DA[0-9A-F]{4})")||
            !head[1].matches("[0-9A-F]+")||head[0].length()!=head[1].length()||
            !head[2].matches("[UKDE]*")||!head[3].matches("[LUKV]*"))throw new IOException();
        Map<String,Integer> index=new HashMap<>();
        for(int i=1;i<parts.length;i++){
            int p=parts[i].lastIndexOf('\t');
            index.put(parts[i].substring(0,p),Integer.valueOf(parts[i].substring(p+1)));
        }
        route=head;ids=index;routeId=id;
    }
    private void load(int id)throws IOException{
        if(id==bookId)return;
        String raw=get(id);
        int p=raw.indexOf('\n');
        if(p<0)throw new IOException();
        String[] list=raw.substring(0,p).split(",");
        for(String c:list)if(!c.matches("(21[0-9A-F]{2}|22[0-9A-F]{4})"))throw new IOException();
        json=raw.substring(p+1);commands=list;bookId=id;
    }
    private static class Invalid extends Exception{
        Invalid(String msg){super(msg);}
    }
    private static void need(boolean b,String why)throws Invalid{if(!b)throw new Invalid(why);}
    private static int val(String s,int at){return Integer.parseInt(s.substring(at,at+2),16);}
    static String decode(String raw,String addr,String c)throws Invalid{
        String expected=(c.startsWith("21")?"61":"62")+c.substring(2);
        StringBuilder p=new StringBuilder();int len=0,seq=0,pending=0;
        for(String line:raw.toUpperCase(Locale.ROOT).split("[\\r\\n>]+")){
            String s=line.replaceAll("\\s+","");
            if(s.isEmpty()||s.equals(c))continue;
            need(!s.equals("NODATA"),"EMPTY");
            need(!s.contains("BUFFERFULL"),"BUFFER");
            need(s.matches("[A-F0-9]+"),"FRAME");
            if(addr.length()==2){
                need(seq==0&&s.length()>=10&&s.length()%2==0&&s.startsWith("F1"+addr,2),"SOURCE");
                int format=val(s,0),offset=(format&63)==0?8:6;
                need((format&192)==128,"FRAME");
                len=offset==6?(format&63):val(s,6);
                int end=offset+len*2;need(len>0&&(s.length()==end||s.length()==end+2),"LENGTH");
                if(s.length()>end){
                    int sum=0;for(int i=0;i<end;i+=2)sum+=val(s,i);
                    need((sum&255)==val(s,end),"CHECKSUM");
                }
                if(len==3&&s.substring(offset,end).equals("7F"+c.substring(0,2)+"78")){
                    need(++pending<=16,"SEQUENCE");continue;
                }
                p.append(s,offset,end);seq=1;continue;
            }
            need(s.startsWith(addr),"SOURCE");s=s.substring(addr.length());
            need(s.length()>=4&&s.length()<=16&&s.length()%2==0,"FRAME");
            int pci=val(s,0);
            if(seq==0){
                if(pci>=1&&pci<=7){
                    len=pci;need(s.length()>=2+len*2,"LENGTH");
                    if(len==3&&s.substring(2,8).equals("7F"+c.substring(0,2)+"78")){
                        need(++pending<=16,"SEQUENCE");continue;
                    }
                    p.append(s.substring(2));
                }else{
                    need((pci>>4)==1&&s.length()==16,"FRAME");len=(pci&15)*256+val(s,2);
                    need(len>7&&len<=512,"LENGTH");p.append(s.substring(4));
                }
            }else{
                need(p.length()<2*len&&pci==32+(seq%16),"SEQUENCE");
                need(s.length()-2>=Math.min(14,2*len-p.length()),"LENGTH");p.append(s.substring(2));
            }
            seq++;
        }
        need(seq!=0,pending>0?"NRC78":"EMPTY");need(p.length()>=2*len,"LENGTH");
        String result=p.substring(0,2*len);
        if(result.startsWith("7F"+c.substring(0,2))&&result.length()==6)throw new Invalid("NRC"+result.substring(4));
        need(result.startsWith(expected),"ECHO");return result;
    }
    static String parsed(String raw,String addr,String c){
        try{return decode(raw,addr,c);}catch(Invalid ex){return "!"+ex.getMessage();}
    }
    // Preserve the actual response address across the WebView boundary. ISO-TP
    // sequencing, length, echo and KWP checksum are validated per responder.
    static String routed(String raw,String expected,String c){
        Map<String,StringBuilder> byRx=new LinkedHashMap<>();
        for(String line:raw.toUpperCase(Locale.ROOT).split("[\\r\\n>]+")){
            String s=line.replaceAll("\\s+","");
            if(s.isEmpty()||s.equals(c))continue;
            String rx;
            if(expected.length()==2&&s.matches("[89AB][0-9A-F]F1[0-9A-F]{6,}")&&s.length()%2==0)
                rx=s.substring(4,6);
            else if(expected.length()==3&&s.length()%2==1&&s.matches("[0-7][A-F0-9]{6,}"))
                rx=s.substring(0,3);
            else if(expected.length()==8&&s.length()%2==0&&s.matches("18DA[A-F0-9]{8,}"))
                rx=s.substring(0,8);
            else return expected+"="+(s.equals("NODATA")?"!EMPTY":s.contains("BUFFERFULL")?"!BUFFER":"!FRAME");
            if(byRx.size()>=64&&!byRx.containsKey(rx))return expected+"=!BUFFER";
            byRx.computeIfAbsent(rx,k->new StringBuilder()).append(s).append('\r');
        }
        StringJoiner result=new StringJoiner(";");
        if(!byRx.containsKey(expected))result.add(expected+(byRx.isEmpty()?"=!EMPTY":"=!SOURCE"));
        for(Map.Entry<String,StringBuilder> part:byRx.entrySet()){
            String rx=part.getKey();
            result.add(rx+"="+parsed(part.getValue().toString(),rx,c));
        }
        return result.toString();
    }
    private static String ascii(String data){
        int n=data.length();while(n>=2&&(val(data,n-2)==0||val(data,n-2)==255))n-=2;
        StringBuilder text=new StringBuilder();
        for(int i=0;i<n;i+=2){int b=val(data,i);if(b<32||b>126||b==58)return "";text.append((char)b);}
        return text.toString().trim().toUpperCase(Locale.ROOT);
    }
    private class Run {
        final ReadChannel.Link link;final ReadChannel.Active active;
        Run(ReadChannel.Link l,ReadChannel.Active a){link=l;active=a;}
        String read(String c)throws IOException,Invalid{
            need(active.ok(),"PAUSE");String raw=link.exchange(c);need(active.ok(),"PAUSE");
            return decode(raw,route[1],c).substring(c.length());
        }
        String idRead(String c)throws IOException,Invalid{
            try{return read(c);}catch(Invalid e){
                if(e.getMessage().equals("EMPTY")||e.getMessage().matches("NRC(11|12|31|7E|7F)"))return "";
                throw e;
            }
        }
        int identify(String vin,boolean known)throws IOException,Invalid{
            String flags=route[3];
            String car=flags.contains("V")?idRead("22F190"):"";
            if(car.isEmpty()&&flags.contains("K")){
                car=idRead("2181");if(car.length()==38)car=car.substring(0,34);
            }
            if(car.length()==38)car=car.substring(0,34);
            if(!car.isEmpty())need(car.length()==34&&vin.equals(ascii(car)),"VIN");
            // These two X95 door controllers have no software-ID list in
            // the pack. Their two common switch configuration records are
            // eligible only with BOTH the matching VIN and a prior identity match.
            if(ids.isEmpty()&&known&&!car.isEmpty()&&
              (routeId==488&&route[0].equals("716")&&route[1].equals("736")&&route[4].equals("5488")||
               routeId==489&&route[0].equals("717")&&route[1].equals("737")&&route[4].equals("5489")))return Integer.parseInt(route[4]);
            Integer match=null;
            if(flags.contains("U")){
                String d=idRead("22F1A0");
                if(!d.isEmpty()){
                    need(d.length()==2,"IDENTITY");
                    String a=ascii(idRead("22F18A")),b=ascii(idRead("22F194")),v=ascii(idRead("22F195"));
                    need(!a.isEmpty()&&!b.isEmpty()&&!v.isEmpty(),"IDENTITY");
                    String suffix=val(d,0)+":"+a+":"+b+":"+v;
                    match=ids.get("U:"+suffix);
                    // Some older units also echo the newer identification DIDs. Both
                    // responses must agree before using an older catalog key.
                    if(match==null&&flags.contains("L")&&ids.containsKey("L:"+suffix)){
                        String legacy=idRead("2180");
                        need(legacy.length()>=36&&suffix.equals(val(legacy,10)+":"+ascii(legacy.substring(12,18))+":"+legacy.substring(28,32)+":"+legacy.substring(32,36)),"IDENTITY");
                        match=ids.get("L:"+suffix);
                    }
                    need(match!=null,"UNKNOWN");
                }
            }
            if(match==null&&flags.contains("L")){
                String d=idRead("2180");
                if(!d.isEmpty()){
                    need(d.length()>=36,"IDENTITY");
                    String supplier=ascii(d.substring(12,18));need(!supplier.isEmpty(),"IDENTITY");
                    match=ids.get("L:"+val(d,10)+":"+supplier+":"+d.substring(28,32)+":"+d.substring(32,36));
                    need(match!=null,"UNKNOWN");
                }
            }
            if(match!=null&&match>=0)return match;
            int common=Integer.parseInt(route[4]);
            if(common>=5000&&(known||!car.isEmpty())&&(match!=null||(!flags.contains("U")&&!flags.contains("L"))))return common;
            throw new Invalid(match==null?"IDENTITY":"AMBIGUOUS");
        }
        String execute(String vin,boolean known,int expected,String requested)throws IOException{
            try{
                int uid=identify(vin,known);
                if(expected>=0)need(uid==expected,"CHANGED");
                try{load(uid);}catch(Exception ex){return "CATALOG";}
                if(expected==-1)return "OK|"+uid+"|"+json.length();
                String[] parts=requested.split(",",-1);
                int[] indexes=new int[parts.length];Set<Integer> used=new HashSet<>();
                for(int i=0;i<parts.length;i++){
                    int j=Integer.parseInt(parts[i]);need(j<commands.length&&!EventRows.contains(uid,j)&&used.add(j),"INPUT");indexes[i]=j;
                }
                StringBuilder out=new StringBuilder("DATA|"+routeId+"|"+uid+"|"+route[1]);
                long start=System.nanoTime();
                for(int j:indexes){
                    if(!active.ok())break;
                    String c=commands[j];
                    if((uid==5488||uid==5489)&&!c.equals("2146")&&!c.equals("2147"))return "INPUT";
                    if(uid==4379&&(c.equals("21A2")||c.equals("2194")))return "INPUT";
                    String a=routed(link.exchange(c),route[1],c);
                    out.append('\t').append(j).append('\t').append(a);
                    if(TimeUnit.NANOSECONDS.toMillis(System.nanoTime()-start)>4500)break;
                }
                return out.indexOf("\t")<0?"PAUSE":out.toString();
            }catch(Invalid e){return e.getMessage();}
        }
    }
    // Resolve only the saved code names to their native indices. No text from this
    // request is forwarded to the adapter. execute() still checks the current UID.
    private String selectedKey="",selected="";
    private static int endOfRow(String s,int start)throws IOException{
        int depth=0;boolean quoted=false;
        for(int i=start;i<s.length();i++){
            char ch=s.charAt(i);
            if(quoted){
                if(ch=='\\')i++;
                else if(ch=='"')quoted=false;
            }else if(ch=='"')quoted=true;
            else if(ch=='[')depth++;
            else if(ch==']'&&--depth==0)return i+1;
        }
        throw new IOException();
    }
    private String select(int uid,String keys)throws IOException{
        load(uid);
        int start=json.indexOf(",[[\"");
        if(start<0)throw new IOException();
        StringBuilder out=new StringBuilder(json.substring(0,start+2));
        List<String> all=Arrays.asList(commands);
        Set<Integer> seen=new HashSet<>();
        for(String code:keys.split(",")){
            int n=all.indexOf(code);
            if(n<0||EventRows.contains(uid,n)||!seen.add(n))throw new IOException();
            String prefix="[\""+commands[n]+"\",";
            int at=json.indexOf(prefix,start+2);
            if(at<0||json.indexOf(prefix,at+1)!=-1)throw new IOException();
            if(seen.size()>1)out.append(',');
            out.append('[').append(n).append(',').append(json,at,endOfRow(json,at)).append(']');
        }
        return out.append("]]").toString();
    }
    String selection(String data){
        if(data==null||data.length()>150||!data.matches("[0-9]{1,4}\\|(21[0-9A-F]{2}|22[0-9A-F]{4})(,(21[0-9A-F]{2}|22[0-9A-F]{4})){0,15}\\|[0-9]{1,8}"))return "";
        String[] parts=data.split("\\|");
        int offset=Integer.parseInt(parts[2]);
        String key=parts[0]+"|"+parts[1];
        try{
            if(!key.equals(selectedKey)){
                selected=select(Integer.parseInt(parts[0]),parts[1]);
                selectedKey=key;
            }
        }catch(Exception e){return "";}
        if(offset>=selected.length())return "";
        int end=Math.min(selected.length(),offset+60000);
        if(Character.isHighSurrogate(selected.charAt(end-1)))end--;
        return selected.substring(offset,end);
    }


    String page(String data){
        if(!data.matches("[0-9]{1,4}\\|[0-9]{1,8}"))return "";
        String[] p=data.split("\\|");int id=Integer.parseInt(p[0]),at=Integer.parseInt(p[1]);
        try{load(id);}catch(Exception e){return "";}
        if(at>=json.length())return "";
        int end=Math.min(json.length(),at+60000);
        if(Character.isHighSurrogate(json.charAt(end-1)))end--;
        return json.substring(at,end);
    }
    String run(String text,ReadChannel.Link link,ReadChannel.Active focus,long ticket)throws IOException{
        if(text==null||text.length()>190||!text.matches("[0-9]{1,4}\\|[A-HJ-NPR-Z0-9]{17}\\|[01]\\|(-1\\||[0-9]{1,4}\\|[0-9]{1,5}(,[0-9]{1,5}){0,15})"))return "INPUT";
        String[] p=text.split("\\|",-1);
        if(p[1].matches("(.)\\1{16}"))return "VIN";
        try{route(Integer.parseInt(p[0]));}catch(Exception e){return "CATALOG";}
        ReadChannel.Active active=()->ticket==generation&&focus.ok();
        Run run=new Run(link,active);
        return ModuleRead.withSignals(route[0]+"/"+route[1]+"/"+route[2]+"_",link,active,
            ()->run.execute(p[1],p[2].equals("1"),Integer.parseInt(p[3]),p[4]));
    }
}


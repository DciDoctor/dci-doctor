package gr.k9k.diagnostics;
import java.io.*;
import java.util.*;
import java.nio.charset.StandardCharsets;

public final class SignalReaderTest {
    static final String VIN="VF1BZ000001234567";
    static final String SID="68:4BE:00B7:8500";
    static void check(boolean b,String m){if(!b)throw new AssertionError(m);}
    static String hex(String s){
        StringBuilder b=new StringBuilder();for(byte v:s.getBytes(StandardCharsets.US_ASCII))b.append(String.format("%02X",v));return b.toString();
    }
    static SignalReader reader=new SignalReader(()->new FileInputStream("signals/parameters.pack"));
    static class Test extends ModuleReadTest.TestELM{
        String identity,vin=VIN,deny="",missing="",route;
        boolean duplicate,interrupt;
        Test(String route,String addr,String identity){super(addr+"/"+addr+"/X");this.identity=identity;this.route=route;}
        public String exchange(String c)throws IOException{
            sent.add(c);
            if(c.equals("ATDPN"))return "A6";
            if(c.startsWith("AT"))return "OK";
            if(c.matches("10(C0|81|03|01)"))return packet("50"+c.substring(2));
            if(c.equals(deny))return packet("7F"+c.substring(0,2)+"31");
            if(c.equals(missing))return "NO DATA";
            if(c.equals("2181"))return packet("6181"+hex(vin)+"ABCD");
            if(c.equals("22F190"))return packet("62F190"+hex(vin));
            String[] p=identity.split(":");
            if(c.equals("2180"))return packet("61800000000000"+String.format("%02X",Integer.valueOf(p[0]))+hex(p[1])+"AD00000000"+p[2]+p[3]+"000000000000");
            if(c.equals("22F1A0"))return packet("62F1A0"+String.format("%02X",Integer.valueOf(p[0])));
            if(c.equals("22F18A"))return packet("62F18A"+hex(p[1]));
            if(c.equals("22F194"))return packet("62F194"+hex(p[2]));
            if(c.equals("22F195"))return packet("62F195"+hex(p[3]));
            if(c.equals("222442")){
                if(interrupt)reader.cancel();
                String a=packet("622442122A");return duplicate?a+"\r"+a:a;
            }
            if(c.equals("222542"))return packet("6225428005");
            if(c.equals("228006"))return packet("62800600FF");
            if(c.equals("2228F3"))return packet("6228F311");
            if(c.equals("2146"))return packet("6146000000000000");
            if(c.equals("2147"))return packet("61470000");
            if(c.equals("21E0"))return packet("61E000");
            if(c.equals("22F187"))return packet("62F187"+hex("SAMPLE1234"));
            if(c.equals("21A0")||c.equals("21A9"))return packet("61"+c.substring(2)+"00".repeat(c.equals("21A0")?61:24));
            throw new AssertionError("Unexpected frame "+c);
        }
        String run(String tail)throws IOException{return reader.run(route+"|"+VIN+"|1|"+tail,this,()->true,reader.guard());}
    }
    public static void main(String[] args)throws Exception{
        check(SignalReader.routed("7E9 05 62 24 42 13 33\r7E8 05 62 24 42 12 2A","7E8","222442").equals("7E9=6224421333;7E8=622442122A"),"mixed addresses");
        check(SignalReader.routed("7E9 05 62 24 42 13 33","7E8","222442").equals("7E8=!SOURCE;7E9=6224421333"),"foreign only");
        check(SignalReader.routed("6224421333","7E8","222442").equals("7E8=!FRAME"),"no source");
        check(SignalReader.routed("83 F1 26 61 46 12","7A","2146").equals("7A=!SOURCE;26=614612"),"KWP source");
        Test oldF=new Test("339","7E8","68:037:0091:C000");
        String canF=oldF.run("-1|");
        check(canF.startsWith("OK|1850|")&&oldF.run("1850|0").contains("7E8=61A0"),"F9Q CAN "+canF);
        Test kline=new Test("1225","7A","20:037:00CB:A000");
        String kwp=kline.run("-1|");
        check(kwp.startsWith("OK|1928|")&&kline.run("1928|0").contains("7A=61A9"),"EDC15 KWP "+kwp);
        Test e=new Test("484","7E8",SID);
        String data=e.run("-1|");check(data.startsWith("OK|4014|"),data);
        StringBuilder json=new StringBuilder();int len=Integer.parseInt(data.split("\\|")[2]);
        while(json.length()<len){String page=reader.page("4014|"+json.length());check(page.length()>0&&page.length()<=60000,"page");json.append(page);}
        check(json.length()==len&&json.toString().contains("CSF upstream temperature"),"load on demand");
        check(e.run("4014|221,449").equals("DATA|484|4014|7E8\t221\t7E8=622442122A\t449\t7E8=6225428005"),"SID measurements");
        e.sent.clear();
        check(e.run("4014|494").equals("INPUT")&&!e.sent.contains("22EF02"),"historical event only");
        check(e.run("4014|221,536").equals("INPUT")&&!e.sent.contains("222442")&&!e.sent.contains("22219F"),"reject mixed event batch before reading");
        check(reader.selection("4014|22219F|0").isEmpty(),"old preset cannot request event values");
        check(EventRows.contains(4379,2),"body fault flags");
        System.out.println("Historical request rejection OK, including restored presets and mixed batches");
        String slice=reader.selection("4014|222442,222542|0");
        check(slice.contains("[221,[\"222442\",5,")&&slice.contains("[449,[\"222542\",5,")&&slice.endsWith("]]"),"saved rows from native pack");
        check(!slice.contains("approvalNumber")&&slice.length()<json.length()/10,"small subset");
        check(reader.selection("4014|222442,222442|0").isEmpty(),"duplicate selection");
        check(reader.selection("4014|2E2442|0").isEmpty(),"no writes in selection");
        check(reader.selection("4014|22FFFF|0").isEmpty(),"unsupported selection");
        check(reader.selection("4014|222442,222542|6").equals(slice.substring(6)),"selection page");
        e.duplicate=true;check(e.run("4014|221").contains("!SEQUENCE"),"duplicate");e.duplicate=false;
        e.missing="222442";check(e.run("4014|221,449").equals("DATA|484|4014|7E8\t221\t7E8=!EMPTY\t449\t7E8=6225428005"),"isolate NO DATA");e.missing="";
        e.deny="222442";check(e.run("4014|221,449").equals("DATA|484|4014|7E8\t221\t7E8=!NRC31\t449\t7E8=6225428005"),"isolate refusal");e.deny="";
        e.sent.clear();e.vin="VF1BZ000001234568";check(e.run("4014|221").equals("VIN")&&!e.sent.contains("222442"),"VIN conflict");e.vin=VIN;
        e.identity="68:4BE:FFFF:FFFF";check(e.run("4014|221").equals("UNKNOWN"),"software conflict");e.identity=SID;
        check(e.run("473|221").equals("CHANGED"),"module mismatch");
        check(e.run("4014|99887").equals("INPUT"),"unknown request");
        check(e.run("4014|221,221").equals("INPUT"),"duplicate index");
        e.sent.clear();check(e.run("4014|2EABCD").equals("INPUT")&&e.sent.isEmpty(),"no raw input");
        e.interrupt=true;check(e.run("4014|221,449").equals("DATA|484|4014|7E8\t221\t7E8=622442122A")&&!e.sent.contains("222542"),"interrupted");e.verifyClean();
        Test group=new Test("484","7E8","44:001:00D6:1000");
        check(group.run("-1|").startsWith("OK|6680|"),"select common fields only");
        check(group.run("4014|221").equals("CHANGED")&&!group.sent.contains("222442"),"never use cached SID on other software");
        for(int i=488;i<=489;i++){
            String rx=i==488?"736":"737";Test door=new Test(""+i,i==488?"736":"737","4:001:0000:0000");
            String file=""+(i+5000);
            check(door.run("-1|").startsWith("OK|"+file+"|"),"door ID "+i);
            check(door.run(file+"|0,1").equals("DATA|"+i+"|"+file+"|"+rx+"\t0\t"+rx+"=6146000000000000\t1\t"+rx+"=61470000"),"door read");
            check(door.run(file+"|2").equals("INPUT"),"door command boundary");
            door.missing="2181";check(!door.run("-1|").startsWith("OK|"),"no VIN");
            door.missing="";
            check(!reader.run(i+"|"+VIN+"|0|-1|",door,()->true,reader.guard()).startsWith("OK|"),"missing identity");
            door.vin="VF1BZ000001234568";check(door.run("-1|").equals("VIN"),"door mismatched VIN");
        }
        check(SignalReader.parsed("7E8 03 7F2278\r7E8 05 622442122A","7E8","222442").equals("622442122A"),"pending with fresh value");
        check(SignalReader.parsed("7E8 03 7F2278","7E8","222442").equals("!NRC78"),"pending only");
        check(SignalReader.parsed("7E8 03 7F2178\r7E8 05 622442122A","7E8","222442").startsWith("!"),"foreign service");
        check(SignalReader.parsed("83F1017F2178\r83F10161E000","01","21E0").equals("61E000"),"KWP pending");
        Test b=new Test("475","765","4:001:140E:1000");check(b.run("-1|").startsWith("OK|473|"),"UCH");check(b.run("473|0").endsWith("62800600FF"),"UCH value");b.verifyClean();
        Test u=new Test("4","775","4:AA9:285F28852R:0000");check(u.run("-1|").startsWith("OK|377|"),"long version");check(u.run("377|0").contains("62F187"),"UDS");
        Test x=new Test("7","18DAF115","100:CONTINENTAL_ENGINE_SYSTEM:0902:3500");
        check(x.run("-1|").startsWith("OK|2099|")&&x.run("2099|0").contains("6228F311"),"29bit");
        Test k=new Test("124","01","24:037:6F7C:1205");
        check(k.run("-1|").startsWith("OK|178|")&&k.run("178|0").endsWith("61E000"),"KWP");
        check(SignalReader.parsed("83 F1 01 61 E0 00 00","01","21E0").equals("!CHECKSUM"),"checksum");
        check(SignalReader.parsed("7E9 05 622442122A","7E8","222442").equals("!SOURCE"),"wrong ECU");
        check(SignalReader.parsed("7E8 05 622441122A","7E8","222442").equals("!ECHO"),"wrong DID");
        check(SignalReader.parsed("7E8 10 0A 622441122A12","7E8","222441").equals("!LENGTH"),"short packet");
        check(SignalReader.parsed("7E8 10 0A 622441122A12\r7E8 22 12345678","7E8","222441").equals("!SEQUENCE"),"out of order");
        check(new SignalReader(()->new ByteArrayInputStream(new byte[24])).run("484|"+VIN+"|1|-1|",e,()->true,0).equals("CATALOG"),"isolate corrupt file");
        System.out.println("Signal bridge tests OK: packaged index, KWP2000, CAN 11/29, real catalog IDs in simulated UCH and SID305, long UDS ID, VIN and software conflicts, bad sequence, wrong address, cancellation, corrupt index, per-request rejection and recovery");
    }
}


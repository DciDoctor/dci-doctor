package gr.k9k.diagnostics;
import java.io.*;
import java.util.*;
import java.nio.file.*;

public final class ModuleReadTest {
    static void check(boolean value, String message){if(!value)throw new AssertionError(message);}
    static class TestELM implements ReadChannel.Link {
        List<String> sent=new ArrayList<>();
        String rx,ignore="",reject="",fail="",protocol="A6";
        TestELM(String route){rx=route.split("/")[1];}
        String packet(String data){
            int n=data.length()/2;
            if(rx.length()==2)return String.format("%02X F1 %s %s",128+n,rx,data);
            if(n<=7)return rx+" 0"+n+" "+data;
            String s=rx+String.format(" 10 %02X ",n)+data.substring(0,12);
            int seq=1;
            for(int i=12;i<data.length();i+=14)s+="\r"+rx+String.format(" %02X ",32+(seq++%16))+data.substring(i,Math.min(i+14,data.length()));
            return s;
        }
        public String exchange(String c)throws IOException{
            sent.add(c);
            if(c.equals(fail))throw new IOException("test");
            if(c.equals(reject))return "?";
            if(c.equals(ignore))return "NO DATA";
            if(c.equals("ATDPN"))return protocol;
            if(c.startsWith("AT"))return "OK\r";
            if(c.matches("10(03|01|C0|81)"))return packet("50"+c.substring(2));
            if(c.equals("2181"))return packet("61815646314B394B44454D3031323334353637");
            if(c.equals("2180"))return packet("61800000000000043030310000000000140E1000");
            if(c.equals("22F190"))return packet("62F1905646314B394B44454D3031323334353637");
            if(c.equals("22F1A0"))return packet("62F1A009");
            if(c.equals("22F18A"))return packet("62F18A303031");
            if(c.equals("22F194"))return packet("62F19430303131");
            if(c.equals("22F195"))return packet("62F19530303030");
            throw new AssertionError("Unexpected service "+c);
        }
        String run(String route)throws IOException{return ModuleRead.run(route,this,()->true);}
        void verifyClean(){
            check(sent.get(sent.size()-1).equals("ATSH7E0"),"restore "+sent);
            for(String c:sent)check(c.matches("AT[A-Z0-9]+|10(01|03|81|C0)|21[A-F0-9]{2}|22[A-F0-9]{4}"),"non-read service "+c);
        }
    }
    public static void main(String[] args)throws Exception{
        List<String> routes=Files.readAllLines(Paths.get(args[0]));
        int n=0,empty=0;
        try(PrintWriter capture=new PrintWriter(args[1],"UTF-8")){
            for(String route:routes){
                TestELM elm=new TestELM(route);
                String wire=elm.run(route);
                if(IdentityPlans.lookup(route).isEmpty()){
                    check(wire.equals("BLOCK")&&elm.sent.isEmpty(),"no identity requests "+route);
                    empty++;continue;
                }
                check(wire.startsWith("READ\t"),route+" "+wire);
                check(elm.sent.stream().anyMatch(x->x.equals("2180")||x.equals("2181")||x.equals("22F190")||x.equals("22F1A0")),route);
                elm.verifyClean();
                capture.println(route+"\t"+Base64.getEncoder().encodeToString(wire.getBytes("US-ASCII")));
                n++;
            }
        }
        check(n==1503&&empty==10&&n+empty==routes.size(),"project route count "+n);
        String uch="745/765/KE/X95";
        TestELM e=new TestELM(uch);
        String s=e.run(uch);
        check(s.contains("\t10C0\t")&&s.contains("\t2180\t")&&e.sent.contains("1081"),s);
        check(e.sent.containsAll(Arrays.asList("ATSH745","ATCRA765","ATFCSH745","ATFCSD300000","ATFCSM1","ATFCSM0","ATCRA")),e.sent.toString());
        for(String c:"04 14FFFFFF 03 07 0A 0101 1902AF 17FF00 020200 090A 0904 22F187 22F189 2EF190 3101".split(" ")){
            check(!Commands.allowed(c)&&!MeasureReads.allowed(c),"bad service "+c);
        }
        for(String c:"0100 010C 0105 0902 22F190 22F194 2180 22FD07".split(" "))check(Commands.allowed(c)||MeasureReads.allowed(c),"lost measurement "+c);
        e=new TestELM(uch);e.reject="ATFCSH745";check(e.run(uch).startsWith("AUTOFC"),"flow");e.verifyClean();
        e=new TestELM(uch);e.reject="ATCRA765";e.run(uch);check(e.sent.contains("ATCF765"),"filter");e.verifyClean();
        e=new TestELM(uch);e.reject="ATSH745";check(e.run(uch).equals("HEADER"),"header");e.verifyClean();
        e=new TestELM(uch);e.fail="2181";try{e.run(uch);throw new AssertionError("expected transport error");}catch(IOException ok){}e.verifyClean();
        e=new TestELM(uch);check(e.run("745/765/KEF/04").equals("BLOCK")&&e.sent.isEmpty(),"route");
        check(ModuleRead.run(uch,e,()->false).equals("PAUSE")&&e.sent.isEmpty(),"pause");
        String ext=routes.stream().filter(t->t.startsWith("18DA")).findFirst().get();
        e=new TestELM(ext);e.run(ext);check(e.sent.contains("ATSP7")&&e.sent.contains("ATCP18")&&e.sent.contains("ATSP6"),"extended");
        e=new TestELM(ext);e.protocol="A8";e.run(ext);check(e.sent.contains("ATSP9")&&e.sent.contains("ATSP8"),"250K");
        e=new TestELM(uch);e.protocol="A5";e.run(uch);check(e.sent.contains("ATSP6")&&e.sent.contains("ATSP5")&&e.sent.contains("ATH1")&&!e.sent.contains("ATH0"),"mixed");
        String id="VF1K9KDEM01234567/2026-12-26_10-40-18_321_1767012053000";
        Archive a=new Archive(Files.createTempDirectory(Paths.get("build"),"archive-").toFile());
        check(a.put(id,"{\"source\":\"UCH\"}","{\"count\":1}","Εγκέφαλος καμπίνας"),"archive write");
        check(a.list().equals("[{\"count\":1}]")&&a.get(id).contains("UCH"),"archive read");
        String sibling=id.replace("321_","322_"),other=id.replace("VF1K9KDEM01234567","NO_VIN");
        check(a.put(sibling,"{\"sibling\":true}","{\"count\":2}","two")&&a.put(other,"{\"other\":true}","{\"count\":3}","three"),"multi archive");
        check(!a.deleteScan("../bad")&&!a.deleteScan("VF1K9KDEM01234567")&&!a.deleteScan(""),"archive scope");
        check(a.deleteScan(id)&&a.get(id).isEmpty()&&!a.deleteScan(id),"single delete");
        check(a.get(sibling).contains("sibling")&&a.get(other).contains("other")&&!a.list().contains("\"count\":1"),"keep unrelated");
        check(!a.put("../bad","{}","{}",""),"archive");
        System.out.println("JVM OK, "+n+" identity-only routes ("+empty+" excluded) with restricted commands plus adapter, recovery and archive tests");
    }
}


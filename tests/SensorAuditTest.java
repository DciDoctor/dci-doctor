package gr.k9k.diagnostics;
import java.util.ArrayList;
final class SensorAuditTest {
    private static void test(boolean flag){if(!flag)throw new AssertionError();}
    public static void main(String[] args)throws Exception{
        ArrayList<String> wire=new ArrayList<>();
        ReadChannel.Link link=c->{wire.add(c);return c.equals("ATDPN")?"A6":c.startsWith("AT")?"OK":"NO DATA";};
        AuditLink a=new AuditLink();
        test(a.read("7E0/222002",link,()->true).equals("!BLOCK"));
        for(String c:new String[]{"2701","2E240B0010","31010000","34","35","36","37","04","14FFFFFF","1003","222002\nATZ","222002FF","190201"}){
            test(a.read("7E0/"+c,link,()->true).equals("!BLOCK"));
        }
        test(wire.isEmpty());
        test(a.read("7DF/0100",link,()->true).equals("NO DATA"));
        test(a.read("7E0/222002",link,()->true).equals("NO DATA"));
        int n=wire.size();
        a.read("7E0/222801",link,()->true);
        test(wire.size()==n+1);
        for(String route:new String[]{"752/2180","752/22F190","752/1904000001FF","752/1902AF","752/222002","76A/22D101","740/222002","7DF/0902","7E0/22D101","744/1904000001FF","000/0100","7E0/222002\r04"}){
            test(a.read(route,link,()->true).equals("!BLOCK"));
        }
        test(wire.size()==n+1);
        for(String route:new String[]{"740/224B00","740/224B03","740/224B0B","740/224B0C","740/224B11","745/226194","745/228002","74D/2102","743/222006","744/22400A"}){
            test(a.read(route,link,()->true).equals("NO DATA"));
        }
        for(String route:new String[]{"745/224B00","743/226194","740/22400A","752/224B03","74D/226194"}){
            test(a.read(route,link,()->true).equals("!BLOCK"));
        }
        test(a.read("740/220200",link,()->false).equals("!PAUSE"));
        test(a.read("740/220200",link,()->true).equals("NO DATA"));
        test(a.read("7E0/1904010501FF",link,()->true).equals("NO DATA"));
        test(a.read("752/1902FF",link,()->true).equals("NO DATA"));
        test(wire.contains("ATCRA772")&&wire.contains("ATFCSH740")&&wire.contains("ATCRA760"));
        a.end(link);
        test(wire.get(wire.size()-1).equals("ATSH7E0")&&wire.contains("ATFCSM0"));
        test(a.read("7E0/222002",link,()->true).equals("!BLOCK"));
        test(a.read("7DF/0100",cmd->"A7",()->true).equals("!PROTOCOL"));
        test(a.read("7DF/0100",cmd->cmd.equals("ATDPN")?"8":"?",()->true).equals("!CONFIG"));
        a.end(link);
        System.out.println("Audit CAN allowlist and adapter restoration OK. SRS DTC-only, no writes, no simulated or off-route requests.");
    }
}

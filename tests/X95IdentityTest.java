package gr.k9k.diagnostics;
import java.io.*;
import java.util.*;
import java.nio.file.*;
/** Round-trip every mapped X95 fingerprint over the real CAN/KWP packet reader. */
public final class X95IdentityTest {
    static class Device extends SignalReaderTest.Test {
        final boolean legacy;
        Device(String[] row){
            super(row[0],row[1],row[2].substring(2));
            legacy=row[2].startsWith("L:");
        }
        public String exchange(String command)throws IOException{
            if(legacy&&command.equals("22F1A0"))return "NO DATA";
            return super.exchange(command);
        }
    }
    public static void main(String[] args)throws Exception{
        int known=0,ambiguous=0;
        Set<String> routes=new HashSet<>();
        for(String line:Files.readAllLines(Paths.get("build/x95.tsv"))){
            String[] row=line.split("\t");
            Device d=new Device(row);
            String raw=d.run("-1|");
            int id=Integer.parseInt(row[3]);
            if(id<0){
                int common=Integer.parseInt(row[4]);
                if(common>=5000?!raw.startsWith("OK|"+common+"|"):!raw.equals("AMBIGUOUS"))throw new AssertionError(line+" "+raw);
                ambiguous++;
            }else{
                if(!raw.startsWith("OK|"+id+"|"))throw new AssertionError(line+" "+raw);
                known++;
            }
            routes.add(row[0]);d.verifyClean();
        }
        if(routes.size()!=40||known!=2022||ambiguous!=9)throw new AssertionError(routes.size()+" "+known+" "+ambiguous);
        System.out.println("X95 and X95PH2 virtual Android reader: "+known+" recognized profile IDs, "+ambiguous+" ambiguous with common-only or no data; two extra door addresses separately tested with VIN and identity gates.");
    }
}

package gr.k9k.diagnostics;
import java.io.*;
import java.util.*;
import java.util.zip.GZIPInputStream;
import java.lang.reflect.*;

public final class CompactPackTest {
    public static void main(String[] args)throws Exception {
        File original=new File(args[0]), packed=new File(args[1]);
        SignalReader reader=new SignalReader(()->new FileInputStream(packed));
        Method get=SignalReader.class.getDeclaredMethod("get",int.class);
        get.setAccessible(true);
        int valid=0,empty=0;long bytes=0;
        try(RandomAccessFile a=new RandomAccessFile(original,"r");RandomAccessFile b=new RandomAccessFile(packed,"r")){
            if(a.readLong()!=0x4b394b5030303031L||b.readLong()!=0x4b394b5030303032L)throw new IOException();
            for(int i=0;i<20000;i++){
                a.seek(8L+8L*i);
                int offset=a.readInt(),size=a.readInt();
                int newOffset=b.readInt(),newSize=b.readInt();
                if(size==0){
                    if(newOffset!=0||newSize!=0)throw new AssertionError(i);
                    empty++;
                    continue;
                }
                byte[] compressed=new byte[size];
                a.seek(offset);a.readFully(compressed);
                byte[] recovered=((String)get.invoke(reader,i)).getBytes("UTF-8");
                try(GZIPInputStream gz=new GZIPInputStream(new ByteArrayInputStream(compressed))){
                    if(!Arrays.equals(gz.readAllBytes(),recovered))throw new AssertionError("Catalog mismatch at "+i);
                }
                bytes+=recovered.length;valid++;
                if(valid%1000==0)System.out.println(valid+" entries compared.");
            }
        }
        if(valid!=7323||valid+empty!=20000)throw new AssertionError("Incomplete pack");
        System.out.println("OK. "+valid+" records, "+bytes+" uncompressed bytes identical; "+empty+" empty slots unchanged.");
    }
}

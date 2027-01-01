package gr.k9k.diagnostics;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ScheduledExecutorService;

/** All transports use the same serialized, prompt-delimited ELM channel.
 * Commands are validated upstream in MainActivity and the read-only drivers. */
interface ElmPort extends Closeable {
    void connect() throws IOException;
    boolean isConnected();
    void write(byte[] command) throws IOException;
    int read() throws IOException;
    void close();

    default String exchange(String command,ScheduledExecutorService timer) throws IOException {
        if(!isConnected())throw new IOException("Δεν υπάρχει σύνδεση με τον ELM327.");
        ReadDeadline deadline=new ReadDeadline(timer,System::nanoTime,this::close,command,true);
        try{
            write((command+"\r").getBytes(StandardCharsets.US_ASCII));
            StringBuilder buffer=new StringBuilder();
            for(int i=0;i<65536;i++){
                int b=read();
                if(b<0)break;
                if(b=='>'){deadline.complete();return buffer.toString();}
                deadline.received(b);
                if(b>0&&b<128)buffer.append((char)b);
            }
            throw new EOFException();
        }catch(IOException e){
            close();
            throw new IOException("Ο ELM327 δεν ολοκλήρωσε την απάντηση. Έλεγξε την τροφοδοσία και συνδέσου ξανά.",e);
        }finally{deadline.cancel();}
    }
}

abstract class StreamElm implements ElmPort {
    private InputStream in;
    private OutputStream out;
    final void streams(InputStream input,OutputStream output){
        in=new BufferedInputStream(input);
        out=output;
    }
    public final void write(byte[] bytes)throws IOException{out.write(bytes);out.flush();}
    public final int read()throws IOException{return in.read();}
}

final class TcpElm extends StreamElm {
    interface Binder { void bind(Socket s, InetAddress host)throws IOException; }
    private final Socket socket=new Socket();
    private final InetSocketAddress endpoint;
    private final Binder binder;
    TcpElm(InetSocketAddress endpoint,Binder binder){
        this.endpoint=endpoint;this.binder=binder;
    }
    static InetSocketAddress local(String target)throws IOException{
        String[] parts=target.split("\\|",-1);
        if(parts.length==3&&parts[0].equals("wifi")&&parts[2].matches("[1-9][0-9]{0,4}")){
            String[] ip=parts[1].split("\\.",-1);
            int port=Integer.parseInt(parts[2]);
            if(ip.length==4&&port<=65535){
                byte[] octets=new byte[4];
                for(int i=0;i<4;i++){
                    if(!ip[i].matches("0|[1-9][0-9]{0,2}")||Integer.parseInt(ip[i])>255)
                        throw new IOException("Μη έγκυρη διεύθυνση IP.");
                    octets[i]=(byte)Integer.parseInt(ip[i]);
                }
                InetAddress host=InetAddress.getByAddress(octets);
                if((host.isSiteLocalAddress()||host.isLinkLocalAddress())&&
                    octets[3]!=0&&octets[3]!=-1)
                    return new InetSocketAddress(host,port);
            }
        }
        throw new IOException("Έλεγξε την τοπική IPv4 και τη θύρα TCP (1–65535).");
    }
    static boolean sameSubnet(InetAddress local,int prefix,InetAddress host){
        if(!(local instanceof Inet4Address)||!(host instanceof Inet4Address)||local.equals(host)
           ||prefix<1||prefix>32)return false;
        int a=java.nio.ByteBuffer.wrap(local.getAddress()).getInt();
        int b=java.nio.ByteBuffer.wrap(host.getAddress()).getInt();
        int mask=-1<<(32-prefix);
        return (a&mask)==(b&mask)&&(prefix>=31||((b&~mask)!=0&&(b&~mask)!=~mask));
    }
    public void connect()throws IOException{
        binder.bind(socket,endpoint.getAddress());
        try{
            socket.setTcpNoDelay(true);
            socket.connect(endpoint,8000);
            streams(socket.getInputStream(),socket.getOutputStream());
        }catch(IOException e){close();throw new IOException("Αποτυχία σύνδεσης Wi-Fi. Έλεγξε το δίκτυο, την IP και τη θύρα του ELM327.",e);}
    }
    public boolean isConnected(){return socket.isConnected()&&!socket.isClosed();}
    public void close(){try{socket.close();}catch(IOException ignored){}}
}

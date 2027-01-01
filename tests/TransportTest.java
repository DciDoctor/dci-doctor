package gr.k9k.diagnostics;

import java.io.*;
import java.net.*;
import java.util.concurrent.*;
import static java.nio.charset.StandardCharsets.US_ASCII;

public final class TransportTest {
    private static void check(boolean b){if(!b)throw new AssertionError();}
    private interface Test{void run()throws Exception;}
    private static void reject(Test test)throws Exception{
        try{test.run();throw new AssertionError("Unexpected success");}catch(IOException expected){}
    }
    private static void wifi(ScheduledExecutorService executor)throws Exception{
        for(String bad:new String[]{"wifi|8.8.8.8|80","wifi|localhost|80","wifi|192.168.1.1|0",
            "wifi|10.1.1.1|65536","wifi|127.0.0.1|5555","wifi|192.168.1.1|35000|",
            "wifi|192.168.1.255|23","wifi|192.168.000.010|1","wifi|10.20.1.256|5",
            "wifi|172.32.0.1|1","ble|192.168.0.10|35000","wifi|192.168.1.1|22\rATZ"})
            reject(()->TcpElm.local(bad));
        for(String ip:new String[]{"192.168.0.10","10.0.0.2","172.16.0.1","172.31.0.1","169.254.1.20"})
            check(TcpElm.local("wifi|"+ip+"|35000").getAddress().getHostAddress().equals(ip));
        InetAddress local=InetAddress.getByName("192.168.0.11");
        check(TcpElm.sameSubnet(local,24,InetAddress.getByName("192.168.0.10")));
        check(!TcpElm.sameSubnet(local,24,local));
        check(!TcpElm.sameSubnet(local,24,InetAddress.getByName("192.168.1.10")));
        check(!TcpElm.sameSubnet(local,25,InetAddress.getByName("192.168.0.127")));
        check(!TcpElm.sameSubnet(local,25,InetAddress.getByName("192.168.0.128")));
        // Only a test socket can supply a loopback endpoint. Android uses TcpElm.local.
        InetAddress loop=InetAddress.getLoopbackAddress();
        try(ServerSocket server=new ServerSocket(0,1,loop)){
            server.setSoTimeout(3500);
            Future<?> mock=executor.submit(()->{
                try(Socket client=server.accept()){
                    client.setSoTimeout(3500);
                    BufferedReader r=new BufferedReader(new InputStreamReader(client.getInputStream(),US_ASCII));
                    OutputStream out=client.getOutputStream();
                    check("ATZ".equals(r.readLine()));
                    out.write("ELM327 v1.5\r>".getBytes(US_ASCII));
                    check("010C".equals(r.readLine()));
                    for(String fragment:new String[]{"41 0","C 0C"," A0\r",">"}){
                        out.write(fragment.getBytes(US_ASCII));out.flush();Thread.sleep(4);
                    }
                    check("010D".equals(r.readLine()));
                    out.write("41 0D ".getBytes(US_ASCII));
                }
                return null;
            });
            boolean[] bound={false};
            try(TcpElm tcp=new TcpElm(new InetSocketAddress(loop,server.getLocalPort()),(s,host)->{
                check(!s.isConnected()&&host.equals(loop));bound[0]=true;
            })){
                tcp.connect();
                check(bound[0]&&tcp.isConnected());
                check("ELM327 v1.5\r".equals(tcp.exchange("ATZ",executor)));
                check("41 0C 0C A0\r".equals(tcp.exchange("010C",executor)));
                reject(()->tcp.exchange("010D",executor));
                check(!tcp.isConnected());
            }
            mock.get(4,TimeUnit.SECONDS);
        }
    }
    private static void ble(ScheduledExecutorService executor)throws Exception{
        for(String[] m:new String[][]{{"fff0","fff2","fff1"},{"ffe0","ffe2","ffe1"},
                 {"ffe0","ffe1","ffe1"},{"6e400001","6e400002","6e400003"}}){
            BleUart b=BleUart.select((s,c)->s.equals(BleUart.id(m[0]))?
                ((c.equals(BleUart.id(m[1]))?BleUart.NO_RESPONSE:0)|
                 (c.equals(BleUart.id(m[2]))?BleUart.INDICATE:0)):0);
            check(b.tx.equals(BleUart.id(m[1]))&&b.rx.equals(BleUart.id(m[2]))&&!b.response&&b.indicate);
        }
        reject(()->BleUart.select((s,c)->0));
        reject(()->BleUart.select((s,c)->BleUart.WRITE));
        reject(()->BleUart.select((s,c)->BleUart.NOTIFY));
        BleUart regular=BleUart.select((s,c)->c.equals(BleUart.id("fff2"))?8:16);
        check(regular.response&&!regular.indicate);
        BleUart.Inbox q=new BleUart.Inbox();
        ElmPort mock=new ElmPort(){
            public void connect(){}
            public boolean isConnected(){return true;}
            public int read()throws IOException{return q.read();}
            public void close(){q.close();}
            public void write(byte[] raw){
                check("010C\r".equals(new String(raw,US_ASCII)));
                for(String part:new String[]{"41"," 0C 0","C A0\r",">"})check(q.append(part.getBytes(US_ASCII)));
            }
        };
        check("41 0C 0C A0\r".equals(mock.exchange("010C",executor)));
        Future<?> waiting=executor.submit(()->{reject(q::read);return null;});
        mock.close();waiting.get(1,TimeUnit.SECONDS);
        check(!q.append(new byte[1]));
        BleUart.Inbox full=new BleUart.Inbox();
        check(full.append(new byte[65536])&&!full.append(new byte[1]));
        reject(full::read);
    }
    public static void main(String[] args)throws Exception{
        ScheduledExecutorService executor=Executors.newScheduledThreadPool(2);
        try{wifi(executor);ble(executor);}finally{executor.shutdownNow();}
        System.out.println("ELM local TCP simulation, address and subnet checks, four BLE mappings, fragmented prompts, disconnect, blocked reader and overflow OK.");
    }
}

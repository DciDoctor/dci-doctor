package gr.k9k.diagnostics;

import java.util.Arrays;
import java.util.Locale;

/** One transient view of an identified physical ECM. No VIN, settings, log or adapter address. */
final class CarTelemetry {
    private static final String[] PIDS={"010C","010B","0133","0142"};
    private final long[] times=new long[PIDS.length];
    private final int[] raw=new int[PIDS.length];
    private String source="";
    private long revision;
    private int cursor;

    static final class Frame {
        final String rpm,boost,volts;
        Frame(String rpm, String boost, String volts){
            this.rpm=rpm;this.boost=boost;this.volts=volts;
        }
    }
    synchronized void bind(String rx){
        revision++;
        source="7E8".equals(rx)||"18DAF110".equals(rx)?rx:"";
        Arrays.fill(raw,-1);
        Arrays.fill(times,0);
        cursor=0;
    }
    synchronized long token(){return revision;}
    synchronized boolean ready(){return !source.isEmpty();}
    // Called at most once per 500 ms by the visible car screen. Reuse readings
    // already received on the phone and never issue a configuration command.
    synchronized String next(long token,long now){
        if(!ready()||token!=revision)return null;
        for(int i=0;i<PIDS.length;i++){
            int at=cursor++%PIDS.length;
            if(cursor>=PIDS.length)cursor=0;
            if(raw[at]<0||now-times[at]>=(at<2?1500:3500))return PIDS[at];
        }
        return null;
    }
    private static int decode(String response,String rx,String pid,int count){
        if(response==null||response.length()>4096)return -1;
        int answer=-1;
        for(String line:response.split("[\\r\\n]+")){
            String s=line.toUpperCase(Locale.ROOT).replaceAll("[ \\t]","");
            if(!s.startsWith(rx))continue;
            // ELM ATH1, ISO 15765 single frame, matching positive Mode 01
            // response, correct length, optional CAN padding. Reject ambiguity.
            String prefix=rx+(count==1?"03":"04")+"41"+pid.substring(2);
            int end=prefix.length()+2*count;
            if(answer!=-1||!s.startsWith(prefix)||s.length()<end||
               s.length()>rx.length()+16||(s.length()-end)%2!=0||!s.matches("[0-9A-F]+"))return -1;
            answer=Integer.parseInt(s.substring(prefix.length(),end),16);
        }
        return answer;
    }
    synchronized void accept(long token,String pid,String response,long sent,long now){
        if(!ready()||token!=revision||now<sent)return;
        int i=Arrays.asList(PIDS).indexOf(pid);
        if(i<0||sent<times[i])return;
        int n=decode(response,source,pid,(i==0||i==3)?2:1);
        if((i==1||i==2||i==3)&&n==0)n=-1;
        raw[i]=n;times[i]=sent;
    }
    private boolean fresh(int i,long now){
        return raw[i]>=0&&now>=times[i]&&now-times[i]<(i<2?3200:6000);
    }
    synchronized Frame snapshot(long now,boolean english){
        Locale lang=english?Locale.UK:Locale.forLanguageTag("el-GR");
        String rpm=fresh(0,now)?Math.round(raw[0]/4.0)+" rpm":null;
        String boost=fresh(1,now)&&fresh(2,now)&&Math.abs(times[1]-times[2])<=4000?
             String.format(lang,"%.2f bar",(raw[1]-raw[2])/100.0):null;
        String volts=fresh(3,now)?String.format(lang,"%.2f V",raw[3]/1000.0):null;
        return new Frame(rpm,boost,volts);
    }
}

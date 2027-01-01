package gr.k9k.diagnostics;
import java.util.*;

public class CarTelemetryTest {
    static void same(Object a,Object b){if(!Objects.equals(a,b))throw new AssertionError(a+" != "+b);}
    static void empty(CarTelemetry.Frame f){same(f.rpm,null);same(f.boost,null);same(f.volts,null);}
    public static void main(String[] args){
        CarTelemetry car=new CarTelemetry();
        long t=car.token();
        same(car.next(t,0),null);
        for(String bad:new String[]{"","7E9","DEMO","18DAF111","ALL",null}){
            car.bind(bad);same(car.ready(),false);
        }
        car.bind("7E8");t=car.token();
        car.accept(t,"010C","7E9 04 41 0C 0C 80\r7E8 04 41 0C 0D 48",100,125);
        car.accept(t,"010B","7E8 03 41 0B B4",200,225);
        car.accept(t,"0133","7E8 03 41 33 64",300,325);
        car.accept(t,"0142","7E8 04 41 42 36 B0 00 00 00",400,415);
        CarTelemetry.Frame f=car.snapshot(430,false);
        same(f.rpm,"850 rpm");same(f.boost,"0,80 bar");same(f.volts,"14,00 V");
        same(car.snapshot(430,true).boost,"0.80 bar");same(car.next(t,430),null);
        same(car.snapshot(3300,true).rpm,null);same(car.snapshot(3400,true).boost,null);
        empty(car.snapshot(6400,true));
        int i=0;
        for(String raw:new String[]{"",null,"7E9 04 41 0C 0D 48","7E8 04 41 0C 0D","7E8 03 41 0C 0D 48","41 0C 0D 48","7E8 04 41 05 AA BB","NO DATA","7E8 04 41 0C 0D 48\r7E8 04 41 0C 0D 49","7E8 04 41 0C 0D XX","7E8 03 7F 01 22"}){
           car.accept(t,"010C",raw,7000+i,7000+i);empty(car.snapshot(7011,true));i++;
        }
        car.accept(t,"010C","7E804410C0000",8000,8010);same(car.snapshot(8011,true).rpm,"0 rpm");
        car.bind("18DAF110");long next=car.token();
        same(car.next(t,8120),null);
        car.accept(t,"010C","7E804410C0D48",8120,8125);empty(car.snapshot(8130,true));
        car.accept(next,"010C","18 DA F1 10 04 41 0C 0C 80",8150,8160);
        same(car.snapshot(8200,true).rpm,"800 rpm");
        car.accept(next,"010C","18 DA F1 10 04 41 0C 0D 48",8149,8205);
        same(car.snapshot(8210,true).rpm,"800 rpm");
        car.bind("7E8");
        Set<String> seen=new HashSet<>();
        for(i=0;i<200;i++){
            String cmd=car.next(car.token(),i*500L);
            if(cmd!=null){same(Commands.allowed(cmd),true);seen.add(cmd);}
        }
        same(seen,new HashSet<>(Arrays.asList("010C","010B","0133","0142")));
        car.bind("");empty(car.snapshot(9000,true));
        System.out.println("Android Auto: CAN 11/29, 4 read-only PIDs, scaling, freshness, zero, foreign, truncated, duplicate, cancelled and reordered replies OK.");
    }
}

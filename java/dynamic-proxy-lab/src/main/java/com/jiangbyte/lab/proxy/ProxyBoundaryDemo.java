package com.jiangbyte.lab.proxy;

import net.sf.cglib.proxy.Enhancer;

public final class ProxyBoundaryDemo {
    private ProxyBoundaryDemo() {
    }

    public static class ReportService {
        public String dailyReport() {
            return "daily";
        }

        public final String version() {
            return "v1";
        }
    }

    public static final class FinalService {
    }

    public static void run() {
        TimingMethodInterceptor interceptor = new TimingMethodInterceptor();
        Enhancer enhancer = new Enhancer();
        enhancer.setSuperclass(ReportService.class);
        enhancer.setCallback(interceptor);
        ReportService proxy = (ReportService) enhancer.create();

        require("daily".equals(proxy.dailyReport()), "普通方法调用结果错误");
        require("v1".equals(proxy.version()), "final 方法调用结果错误");
        require(
                interceptor.records().stream().anyMatch(record -> record.contains("dailyReport")),
                "普通方法应该被 CGLIB 拦截");
        require(
                interceptor.records().stream().noneMatch(record -> record.contains("version")),
                "final 方法不应该被 CGLIB 拦截");

        boolean finalClassRejected = false;
        try {
            Enhancer finalEnhancer = new Enhancer();
            finalEnhancer.setSuperclass(FinalService.class);
            finalEnhancer.setCallback(new TimingMethodInterceptor());
            finalEnhancer.create();
        } catch (IllegalArgumentException expected) {
            finalClassRejected = true;
        }
        require(finalClassRejected, "CGLIB 应该拒绝继承 final 类");

        System.out.println("普通方法被拦截: dailyReport");
        System.out.println("final 方法未拦截: version");
        System.out.println("final 类无法被继承: FinalService");
    }

    private static void require(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
        }
    }
}

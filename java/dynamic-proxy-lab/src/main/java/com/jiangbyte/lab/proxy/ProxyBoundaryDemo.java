package com.jiangbyte.lab.proxy;

import net.sf.cglib.proxy.Enhancer;

/**
 * CGLIB 代理边界演示。
 *
 * <p>验证继承式代理的两个硬限制：不能继承 {@code final} 类，
 * 也无法拦截目标类中声明为 {@code final} 的方法。
 */
public final class ProxyBoundaryDemo {
    private ProxyBoundaryDemo() {
    }

    /**
     * 普通类，CGLIB 可以生成它的子类。
     */
    public static class ReportService {
        // 非 final 方法可以被子类重写，因此调用会进入 MethodInterceptor。
        public String dailyReport() {
            return "daily";
        }

        // final 方法不能被子类重写，CGLIB 代理会直接执行这里的原始实现。
        public final String version() {
            return "v1";
        }
    }

    /**
     * final 类禁止继承，因此 Enhancer 无法为它生成子类代理。
     */
    public static final class FinalService {
    }

    /**
     * 运行 final 方法和 final 类的边界验证。
     */
    public static void run() {
        TimingMethodInterceptor interceptor = new TimingMethodInterceptor();

        // 为非 final 类 ReportService 生成代理子类。
        Enhancer enhancer = new Enhancer();
        enhancer.setSuperclass(ReportService.class);
        enhancer.setCallback(interceptor);
        ReportService proxy = (ReportService) enhancer.create();

        // 普通方法可重写，调用会进入拦截器；final 方法不可重写，调用不会进入拦截器。
        require("daily".equals(proxy.dailyReport()), "普通方法调用结果错误");
        require("v1".equals(proxy.version()), "final 方法调用结果错误");

        // 通过拦截记录确认：dailyReport 有记录，version 没有记录。
        require(
                interceptor.records().stream().anyMatch(record -> record.contains("dailyReport")),
                "普通方法应该被 CGLIB 拦截");
        require(
                interceptor.records().stream().noneMatch(record -> record.contains("version")),
                "final 方法不应该被 CGLIB 拦截");

        // 尝试为 final 类生成子类代理，Enhancer 会在创建阶段抛出 IllegalArgumentException。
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

        // 输出三个边界结论，和代码中的断言结果一一对应。
        System.out.println("普通方法被拦截: dailyReport");
        System.out.println("final 方法未拦截: version");
        System.out.println("final 类无法被继承: FinalService");
    }

    /**
     * 断言条件成立，否则终止演示并抛出明确的错误信息。
     */
    private static void require(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
        }
    }
}

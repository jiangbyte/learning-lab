package com.jiangbyte.lab.proxy;

/**
 * 动态代理实验的统一运行入口。
 *
 * <p>依次执行 JDK 动态代理、CGLIB 动态代理和边界验证，任一断言失败都会直接退出。
 */
public final class ProxyLabMain {
    private ProxyLabMain() {
    }

    /**
     * 程序入口。
     *
     * @param args 命令行参数，本示例不使用
     */
    public static void main(String[] args) {
        // 第一部分：接口式代理，覆盖返回值、异常解包和无接口边界。
        System.out.println("===== JDK 动态代理 =====");
        JdkProxyDemo.run();

        System.out.println();
        // 第二部分：继承式代理，覆盖具体类、无接口目标类和异常透传。
        System.out.println("===== CGLIB 动态代理 =====");
        CglibProxyDemo.run();

        System.out.println();
        // 第三部分：验证 final 方法和 final 类不能被 CGLIB 正常代理。
        System.out.println("===== 边界验证 =====");
        ProxyBoundaryDemo.run();
    }
}

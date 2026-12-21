package com.jiangbyte.lab.proxy;

public final class ProxyLabMain {
    private ProxyLabMain() {
    }

    public static void main(String[] args) {
        System.out.println("===== JDK 动态代理 =====");
        JdkProxyDemo.run();

        System.out.println();
        System.out.println("===== CGLIB 动态代理 =====");
        CglibProxyDemo.run();

        System.out.println();
        System.out.println("===== 边界验证 =====");
        ProxyBoundaryDemo.run();
    }
}

package com.jiangbyte.lab.proxy;

import java.lang.reflect.Proxy;
import java.util.Arrays;

public final class JdkProxyDemo {
    private JdkProxyDemo() {
    }

    public static void run() {
        OrderService target = new OrderServiceImpl();
        TimingInvocationHandler handler = new TimingInvocationHandler(target);
        OrderService proxy = (OrderService) Proxy.newProxyInstance(
                OrderService.class.getClassLoader(),
                new Class<?>[] {OrderService.class},
                handler);

        String orderId = proxy.createOrder("u-1001", "book");
        require("ORDER-u-1001-book".equals(orderId), "JDK 代理返回订单号错误: " + orderId);

        boolean exceptionPreserved = false;
        try {
            proxy.pay(orderId, 0);
        } catch (IllegalArgumentException expected) {
            exceptionPreserved = expected.getMessage().contains("支付金额");
        }
        require(exceptionPreserved, "JDK 代理没有原样透传业务异常");
        require(Proxy.isProxyClass(proxy.getClass()), "代理类应由 Proxy 生成");
        require(Proxy.getInvocationHandler(proxy) == handler, "InvocationHandler 不匹配");

        verifyInterfaceRequirement();

        System.out.println("代理类: " + proxy.getClass().getName());
        System.out.println("实现接口: " + Arrays.toString(proxy.getClass().getInterfaces()));
        System.out.println("订单结果: " + orderId);
        System.out.println("业务异常: IllegalArgumentException 已原样透传");
        System.out.println("调用记录: " + handler.records());
    }

    private static void verifyInterfaceRequirement() {
        InventoryService target = new InventoryService();
        Class<?>[] interfaces = InventoryService.class.getInterfaces();
        Object proxy = Proxy.newProxyInstance(
                InventoryService.class.getClassLoader(),
                interfaces,
                new TimingInvocationHandler(target));

        boolean exposesStockOf = Arrays.stream(proxy.getClass().getMethods())
                .anyMatch(method -> method.getName().equals("stockOf"));
        require(interfaces.length == 0, "InventoryService 不应实现接口");
        require(!(proxy instanceof InventoryService), "JDK Proxy 不是目标类的子类");
        require(!exposesStockOf, "JDK Proxy 不应凭空出现 stockOf 方法");
        System.out.println("无接口目标: JDK Proxy 无法暴露 InventoryService.stockOf");
    }

    private static void require(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
        }
    }
}

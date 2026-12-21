package com.jiangbyte.lab.proxy;

import java.lang.reflect.Proxy;
import java.util.Arrays;

/**
 * JDK 动态代理演示。
 *
 * <p>展示如何用接口、真实目标和 {@link java.lang.reflect.InvocationHandler} 生成代理对象，
 * 并验证返回值、业务异常和“代理只暴露接口方法”的边界。
 */
public final class JdkProxyDemo {
    private JdkProxyDemo() {
    }

    /**
     * 运行 JDK 动态代理示例。
     */
    public static void run() {
        // 1. 创建真实业务对象，并把它交给调用处理器保存。
        OrderService target = new OrderServiceImpl();
        TimingInvocationHandler handler = new TimingInvocationHandler(target);

        // 2. 在运行时生成实现 OrderService 的代理类。
        // 参数依次为：类加载器、要实现的接口数组、统一处理方法调用的 InvocationHandler。
        OrderService proxy = (OrderService) Proxy.newProxyInstance(
                OrderService.class.getClassLoader(),
                new Class<?>[] {OrderService.class},
                handler);

        // 3. 调用代理上的接口方法，实际会进入 handler.invoke 后再转发给 target。
        String orderId = proxy.createOrder("u-1001", "book");
        require("ORDER-u-1001-book".equals(orderId), "JDK 代理返回订单号错误: " + orderId);

        // 4. 故意传入 0 分，验证业务异常穿过反射后仍然保持 IllegalArgumentException 类型。
        boolean exceptionPreserved = false;
        try {
            proxy.pay(orderId, 0);
        } catch (IllegalArgumentException expected) {
            exceptionPreserved = expected.getMessage().contains("支付金额");
        }
        require(exceptionPreserved, "JDK 代理没有原样透传业务异常");

        // 5. Proxy.isProxyClass 和 getInvocationHandler 用来确认代理确实由 JDK 生成并绑定了当前处理器。
        require(Proxy.isProxyClass(proxy.getClass()), "代理类应由 Proxy 生成");
        require(Proxy.getInvocationHandler(proxy) == handler, "InvocationHandler 不匹配");

        // 6. 单独验证没有接口的目标类无法通过 JDK 代理暴露业务方法。
        verifyInterfaceRequirement();

        // 输出运行时生成的类名和接口列表，帮助观察代理类的真实形态。
        System.out.println("代理类: " + proxy.getClass().getName());
        System.out.println("实现接口: " + Arrays.toString(proxy.getClass().getInterfaces()));
        System.out.println("订单结果: " + orderId);
        System.out.println("业务异常: IllegalArgumentException 已原样透传");
        System.out.println("调用记录: " + handler.records());
    }

    /**
     * 验证 JDK 代理只负责接口契约，不会把无接口目标类的业务方法凭空带出来。
     */
    private static void verifyInterfaceRequirement() {
        // InventoryService 没有实现接口，因此 getInterfaces() 返回空数组。
        InventoryService target = new InventoryService();
        Class<?>[] interfaces = InventoryService.class.getInterfaces();

        // Java 21 允许传入空接口数组并创建代理，但这个代理不是 InventoryService 的子类。
        Object proxy = Proxy.newProxyInstance(
                InventoryService.class.getClassLoader(),
                interfaces,
                new TimingInvocationHandler(target));

        // 检查代理类的方法列表，确认没有出现目标类自己的 stockOf 方法。
        boolean exposesStockOf = Arrays.stream(proxy.getClass().getMethods())
                .anyMatch(method -> method.getName().equals("stockOf"));
        require(interfaces.length == 0, "InventoryService 不应实现接口");
        require(!(proxy instanceof InventoryService), "JDK Proxy 不是目标类的子类");
        require(!exposesStockOf, "JDK Proxy 不应凭空出现 stockOf 方法");
        System.out.println("无接口目标: JDK Proxy 无法暴露 InventoryService.stockOf");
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

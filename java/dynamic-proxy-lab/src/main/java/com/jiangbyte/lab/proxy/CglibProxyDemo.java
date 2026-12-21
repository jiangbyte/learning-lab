package com.jiangbyte.lab.proxy;

import net.sf.cglib.proxy.Enhancer;

/**
 * CGLIB 动态代理演示。
 *
 * <p>Enhancer 会在运行时生成目标类的子类。调用子类上可重写的方法时，请求会先进入
 * {@link TimingMethodInterceptor}，再由 {@code MethodProxy.invokeSuper} 回到父类实现。
 */
public final class CglibProxyDemo {
    private CglibProxyDemo() {
    }

    /**
     * 运行 CGLIB 动态代理示例，同时代理有接口和没有接口的目标类。
     */
    public static void run() {
        // 同一个拦截器可以被多个 Enhancer 生成的代理复用，统一收集调用记录。
        TimingMethodInterceptor interceptor = new TimingMethodInterceptor();

        // 1. 为 OrderServiceImpl 生成子类。
        // setSuperclass 指定要继承的父类，setCallback 指定方法拦截器。
        Enhancer orderEnhancer = new Enhancer();
        orderEnhancer.setSuperclass(OrderServiceImpl.class);
        orderEnhancer.setCallback(interceptor);
        // create() 会实例化生成的子类，并调用父类的无参构造器。
        OrderServiceImpl orderProxy = (OrderServiceImpl) orderEnhancer.create();

        // 2. 调用非 final 方法，请求会进入 TimingMethodInterceptor.intercept。
        String orderId = orderProxy.createOrder("u-1001", "book");
        require("ORDER-u-1001-book".equals(orderId), "CGLIB 代理返回订单号错误: " + orderId);

        // CGLIB 代理是目标类的子类，因此既符合父类类型，也符合它实现的接口。
        require(orderProxy instanceof OrderService, "CGLIB 代理也是 OrderService");
        require(
                orderProxy.getClass().getSuperclass() == OrderServiceImpl.class,
                "CGLIB 代理应继承目标类");

        // 3. 验证业务异常没有被额外包装，调用方直接接收到 IllegalArgumentException。
        boolean exceptionPreserved = false;
        try {
            orderProxy.pay(orderId, 0);
        } catch (IllegalArgumentException expected) {
            exceptionPreserved = expected.getMessage().contains("支付金额");
        }
        require(exceptionPreserved, "CGLIB 代理没有原样透传业务异常");

        // 4. InventoryService 没有接口，CGLIB 依然可以继承它并拦截其中的非 final 方法。
        Enhancer inventoryEnhancer = new Enhancer();
        inventoryEnhancer.setSuperclass(InventoryService.class);
        inventoryEnhancer.setCallback(interceptor);
        InventoryService inventoryProxy = (InventoryService) inventoryEnhancer.create();
        int stock = inventoryProxy.stockOf("book");
        require(stock == 12, "CGLIB 代理返回库存错误: " + stock);

        // 打印生成的子类、父类和拦截记录，观察 CGLIB 的继承式代理结果。
        System.out.println("代理类: " + orderProxy.getClass().getName());
        System.out.println("父类: " + orderProxy.getClass().getSuperclass().getName());
        System.out.println("订单结果: " + orderId);
        System.out.println("业务异常: IllegalArgumentException 已原样透传");
        System.out.println("无接口目标: InventoryService.stockOf=12");
        System.out.println("调用记录: " + interceptor.records());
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

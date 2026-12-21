package com.jiangbyte.lab.proxy;

import net.sf.cglib.proxy.Enhancer;

public final class CglibProxyDemo {
    private CglibProxyDemo() {
    }

    public static void run() {
        TimingMethodInterceptor interceptor = new TimingMethodInterceptor();

        Enhancer orderEnhancer = new Enhancer();
        orderEnhancer.setSuperclass(OrderServiceImpl.class);
        orderEnhancer.setCallback(interceptor);
        OrderServiceImpl orderProxy = (OrderServiceImpl) orderEnhancer.create();

        String orderId = orderProxy.createOrder("u-1001", "book");
        require("ORDER-u-1001-book".equals(orderId), "CGLIB 代理返回订单号错误: " + orderId);
        require(orderProxy instanceof OrderService, "CGLIB 代理也是 OrderService");
        require(
                orderProxy.getClass().getSuperclass() == OrderServiceImpl.class,
                "CGLIB 代理应继承目标类");

        boolean exceptionPreserved = false;
        try {
            orderProxy.pay(orderId, 0);
        } catch (IllegalArgumentException expected) {
            exceptionPreserved = expected.getMessage().contains("支付金额");
        }
        require(exceptionPreserved, "CGLIB 代理没有原样透传业务异常");

        Enhancer inventoryEnhancer = new Enhancer();
        inventoryEnhancer.setSuperclass(InventoryService.class);
        inventoryEnhancer.setCallback(interceptor);
        InventoryService inventoryProxy = (InventoryService) inventoryEnhancer.create();
        int stock = inventoryProxy.stockOf("book");
        require(stock == 12, "CGLIB 代理返回库存错误: " + stock);

        System.out.println("代理类: " + orderProxy.getClass().getName());
        System.out.println("父类: " + orderProxy.getClass().getSuperclass().getName());
        System.out.println("订单结果: " + orderId);
        System.out.println("业务异常: IllegalArgumentException 已原样透传");
        System.out.println("无接口目标: InventoryService.stockOf=12");
        System.out.println("调用记录: " + interceptor.records());
    }

    private static void require(boolean condition, String message) {
        if (!condition) {
            throw new AssertionError(message);
        }
    }
}

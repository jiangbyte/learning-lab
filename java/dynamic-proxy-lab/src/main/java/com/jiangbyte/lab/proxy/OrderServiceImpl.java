package com.jiangbyte.lab.proxy;

public class OrderServiceImpl implements OrderService {
    @Override
    public String createOrder(String userId, String sku) {
        pause(20);
        return "ORDER-" + userId + "-" + sku;
    }

    @Override
    public void pay(String orderId, int cents) {
        pause(10);
        if (cents <= 0) {
            throw new IllegalArgumentException("支付金额必须大于 0: " + cents);
        }
        if (orderId == null || orderId.isBlank()) {
            throw new IllegalArgumentException("订单号不能为空");
        }
    }

    private static void pause(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("线程被中断", exception);
        }
    }
}

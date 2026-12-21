package com.jiangbyte.lab.proxy;

public interface OrderService {
    String createOrder(String userId, String sku);

    void pay(String orderId, int cents);
}

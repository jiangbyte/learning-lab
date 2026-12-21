package com.jiangbyte.lab.proxy;

/**
 * 订单业务接口。
 *
 * <p>JDK 动态代理只能代理接口中声明的方法，因此这里先定义代理需要暴露的业务契约。
 * CGLIB 示例会直接继承接口的实现类，不依赖这个接口本身。
 */
public interface OrderService {
    /**
     * 创建订单。
     *
     * @param userId 用户 ID
     * @param sku 商品编号
     * @return 创建成功的订单号
     */
    String createOrder(String userId, String sku);

    /**
     * 支付订单。
     *
     * @param orderId 订单号
     * @param cents 支付金额，单位为分
     * @throws IllegalArgumentException 金额不大于 0 或订单号为空时抛出
     */
    void pay(String orderId, int cents);
}

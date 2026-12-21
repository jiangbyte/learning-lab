package com.jiangbyte.lab.proxy;

/**
 * 订单服务的普通实现，同时作为 JDK 代理和 CGLIB 代理的业务目标。
 *
 * <p>这个类没有声明为 {@code final}，因为 CGLIB 需要生成它的子类；
 * 类使用隐式无参构造器，便于 {@code Enhancer#create()} 直接创建代理实例。
 */
public class OrderServiceImpl implements OrderService {
    @Override
    public String createOrder(String userId, String sku) {
        // 故意停顿 20ms，让代理记录中的耗时差异可见，和代理机制本身无关。
        pause(20);
        // 返回固定格式的订单号，方便测试中直接断言业务结果。
        return "ORDER-" + userId + "-" + sku;
    }

    @Override
    public void pay(String orderId, int cents) {
        // 停顿 10ms，同样是为了观察拦截器的计时逻辑。
        pause(10);
        // 金额不合法时主动抛出业务异常，用来验证代理不会改变异常类型。
        if (cents <= 0) {
            throw new IllegalArgumentException("支付金额必须大于 0: " + cents);
        }
        // 订单号为空也属于参数校验失败。
        if (orderId == null || orderId.isBlank()) {
            throw new IllegalArgumentException("订单号不能为空");
        }
    }

    /**
     * 模拟业务处理耗时。
     *
     * @param millis 休眠毫秒数
     */
    private static void pause(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException exception) {
            // 恢复中断标记，避免把线程被中断的信号吞掉。
            Thread.currentThread().interrupt();
            // 把受检异常转换成运行时异常，让业务方法签名保持简洁。
            throw new IllegalStateException("线程被中断", exception);
        }
    }
}

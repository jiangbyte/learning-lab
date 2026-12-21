package com.jiangbyte.lab.proxy;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

/**
 * JDK 动态代理的调用处理器。
 *
 * <p>代理类负责实现目标接口，但不会自己编写业务逻辑。每次调用代理接口中的方法，
 * JVM 都会先进入 {@link #invoke(Object, Method, Object[])}，由它统一完成计时，
 * 再把调用转发给真实的目标对象。
 */
public final class TimingInvocationHandler implements InvocationHandler {
    /** 被代理的真实业务对象，JDK 代理通过组合而不是继承来复用它。 */
    private final Object target;

    /** 按调用顺序记录方法耗时；示例为单线程访问，生产代码需要根据并发场景选择集合。 */
    private final List<String> records = new ArrayList<>();

    /**
     * 创建调用处理器。
     *
     * @param target 被代理的真实对象
     */
    public TimingInvocationHandler(Object target) {
        this.target = Objects.requireNonNull(target, "target");
    }

    /**
     * 拦截代理对象上的接口方法调用，在调用前后记录耗时。
     *
     * @param proxy 运行时生成的代理对象；不要在方法内部直接调用它，否则可能再次进入当前处理器
     * @param method 当前被调用的接口方法
     * @param args 方法参数；无参方法对应的值可能为 {@code null}
     * @return 真实业务方法的返回值
     * @throws Throwable 真实业务方法抛出的异常
     */
    @Override
    public Object invoke(Object proxy, Method method, Object[] args) throws Throwable {
        // 从进入拦截器开始计时，finally 中统一结算，成功和失败调用都能留下记录。
        long start = System.nanoTime();
        try {
            // 通过反射把调用转发给真实对象；Method.invoke 支持 args 为 null 的无参调用。
            return method.invoke(target, args);
        } catch (InvocationTargetException exception) {
            // 反射 API 会把业务异常包装成 InvocationTargetException。
            // 这里取出 cause 重新抛出，保证调用方看到的仍然是原始异常类型。
            Throwable cause = exception.getCause();
            throw cause != null ? cause : exception;
        } finally {
            // 只有在调用真正执行过之后才记录耗时；即使业务方法抛异常也会进入这里。
            long elapsedMillis = (System.nanoTime() - start) / 1_000_000;
            records.add("JDK " + method.getName() + " " + elapsedMillis + "ms");
        }
    }

    /**
     * 返回当前调用记录的只读快照。
     *
     * @return 按发生顺序排列的调用耗时记录
     */
    public List<String> records() {
        return List.copyOf(records);
    }
}

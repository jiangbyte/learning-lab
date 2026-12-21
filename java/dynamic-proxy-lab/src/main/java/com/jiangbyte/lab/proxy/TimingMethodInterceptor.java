package com.jiangbyte.lab.proxy;

import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;

import net.sf.cglib.proxy.MethodInterceptor;
import net.sf.cglib.proxy.MethodProxy;

/**
 * CGLIB 动态代理的方法拦截器。
 *
 * <p>CGLIB 会为目标类生成一个子类，只有当方法可以被重写时，调用才会进入这里。
 * {@code final}、{@code private}、{@code static} 方法都不会进入该方法。
 */
public final class TimingMethodInterceptor implements MethodInterceptor {
    /** 按调用顺序记录方法耗时；演示代码默认单线程执行。 */
    private final List<String> records = new ArrayList<>();

    /**
     * 拦截 CGLIB 生成子类上的可重写方法。
     *
     * @param proxy CGLIB 生成的子类实例
     * @param method 当前被拦截的方法
     * @param args 方法参数；无参方法时可能为 {@code null}
     * @param methodProxy CGLIB 生成的方法代理，用于快速调用父类原始实现
     * @return 原始方法的返回值
     * @throws Throwable 原始方法抛出的异常
     */
    @Override
    public Object intercept(
            Object proxy,
            Method method,
            Object[] args,
            MethodProxy methodProxy) throws Throwable {
        // 在调用父类实现前开始计时。
        long start = System.nanoTime();
        try {
            // invokeSuper 直接进入父类方法，不需要额外持有目标对象，也不走 Method.invoke 反射。
            return methodProxy.invokeSuper(proxy, args);
        } finally {
            // 业务方法抛异常时 finally 仍会执行，因此失败调用也能被计时。
            // 与 JDK 代理不同，invokeSuper 抛出的业务异常不会被 InvocationTargetException 包装。
            long elapsedMillis = (System.nanoTime() - start) / 1_000_000;
            records.add("CGLIB " + method.getName() + " " + elapsedMillis + "ms");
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

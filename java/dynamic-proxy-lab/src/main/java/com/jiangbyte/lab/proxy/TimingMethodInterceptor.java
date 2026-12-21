package com.jiangbyte.lab.proxy;

import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;

import net.sf.cglib.proxy.MethodInterceptor;
import net.sf.cglib.proxy.MethodProxy;

public final class TimingMethodInterceptor implements MethodInterceptor {
    private final List<String> records = new ArrayList<>();

    @Override
    public Object intercept(
            Object proxy,
            Method method,
            Object[] args,
            MethodProxy methodProxy) throws Throwable {
        long start = System.nanoTime();
        try {
            return methodProxy.invokeSuper(proxy, args);
        } finally {
            long elapsedMillis = (System.nanoTime() - start) / 1_000_000;
            records.add("CGLIB " + method.getName() + " " + elapsedMillis + "ms");
        }
    }

    public List<String> records() {
        return List.copyOf(records);
    }
}

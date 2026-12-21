package com.jiangbyte.lab.proxy;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

public final class TimingInvocationHandler implements InvocationHandler {
    private final Object target;
    private final List<String> records = new ArrayList<>();

    public TimingInvocationHandler(Object target) {
        this.target = Objects.requireNonNull(target, "target");
    }

    @Override
    public Object invoke(Object proxy, Method method, Object[] args) throws Throwable {
        long start = System.nanoTime();
        try {
            return method.invoke(target, args);
        } catch (InvocationTargetException exception) {
            Throwable cause = exception.getCause();
            throw cause != null ? cause : exception;
        } finally {
            long elapsedMillis = (System.nanoTime() - start) / 1_000_000;
            records.add("JDK " + method.getName() + " " + elapsedMillis + "ms");
        }
    }

    public List<String> records() {
        return List.copyOf(records);
    }
}

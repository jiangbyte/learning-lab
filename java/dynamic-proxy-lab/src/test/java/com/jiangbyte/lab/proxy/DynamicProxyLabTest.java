package com.jiangbyte.lab.proxy;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;

import org.junit.jupiter.api.Test;

/**
 * 动态代理实验的自动化测试入口。
 *
 * <p>每个演示类内部都会用 {@code require} 校验返回值和边界结论；
 * 测试通过 {@link org.junit.jupiter.api.Assertions#assertDoesNotThrow} 捕获任何断言失败，
 * 让 Maven 的 {@code mvn test} 能同时完成编译和行为验证。
 */
class DynamicProxyLabTest {
    /** 验证 JDK 动态代理的调用转发、异常透传和无接口限制。 */
    @Test
    void jdkDynamicProxyDemoPasses() {
        assertDoesNotThrow(JdkProxyDemo::run);
    }

    /** 验证 CGLIB 的继承式代理、无接口目标类和异常透传。 */
    @Test
    void cglibDynamicProxyDemoPasses() {
        assertDoesNotThrow(CglibProxyDemo::run);
    }

    /** 验证 CGLIB 无法拦截 final 方法，也无法为 final 类生成子类。 */
    @Test
    void proxyBoundariesBehaveAsDocumented() {
        assertDoesNotThrow(ProxyBoundaryDemo::run);
    }
}

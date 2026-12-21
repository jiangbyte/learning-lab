package com.jiangbyte.lab.proxy;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;

import org.junit.jupiter.api.Test;

class DynamicProxyLabTest {
    @Test
    void jdkDynamicProxyDemoPasses() {
        assertDoesNotThrow(JdkProxyDemo::run);
    }

    @Test
    void cglibDynamicProxyDemoPasses() {
        assertDoesNotThrow(CglibProxyDemo::run);
    }

    @Test
    void proxyBoundariesBehaveAsDocumented() {
        assertDoesNotThrow(ProxyBoundaryDemo::run);
    }
}

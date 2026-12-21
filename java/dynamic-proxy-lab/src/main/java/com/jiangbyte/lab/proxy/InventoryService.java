package com.jiangbyte.lab.proxy;

public class InventoryService {
    public int stockOf(String sku) {
        return "book".equals(sku) ? 12 : 0;
    }
}

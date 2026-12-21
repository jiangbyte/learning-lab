package com.jiangbyte.lab.proxy;

/**
 * 没有实现任何接口的具体类。
 *
 * <p>JDK 动态代理只能根据接口生成方法，无法暴露这里的 {@link #stockOf(String)}；
 * CGLIB 通过继承生成子类，所以可以直接代理这个类。
 */
public class InventoryService {
    /**
     * 查询库存。
     *
     * <p>方法没有声明为 {@code final}，因此 CGLIB 生成的子类可以重写并拦截它。
     *
     * @param sku 商品编号
     * @return 库存数量
     */
    public int stockOf(String sku) {
        return "book".equals(sku) ? 12 : 0;
    }
}

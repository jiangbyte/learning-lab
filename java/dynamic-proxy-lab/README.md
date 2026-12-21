# JDK 动态代理与 CGLIB 动态代理

这个实验用同一套订单服务分别实现 JDK Proxy 和 CGLIB 代理，并验证：

- JDK Proxy 基于接口生成代理类；
- CGLIB 基于继承生成目标类的子类；
- 两种代理都能透传原始业务异常；
- JDK Proxy 只能暴露接口中的方法，无接口目标无法通过代理调用其业务方法；
- CGLIB 可以代理没有接口的具体类；
- CGLIB 无法继承 `final` 类，也无法拦截 `final` 方法。

## 环境

- JDK 17 或更高版本
- Maven 3.9 或更高版本

## 运行

```bash
cd java/dynamic-proxy-lab
mvn test
bash run.sh
```

`mvn test` 执行三个行为验证，`bash run.sh` 打印两种代理的生成结果、调用链和边界行为。

## 目录

```text
src/main/java/com/jiangbyte/lab/proxy/
├── OrderService.java              # 业务接口
├── OrderServiceImpl.java          # 业务实现
├── InventoryService.java          # 没有接口的具体类
├── TimingInvocationHandler.java   # JDK 代理拦截器
├── TimingMethodInterceptor.java   # CGLIB 代理拦截器
├── JdkProxyDemo.java              # JDK Proxy 示例
├── CglibProxyDemo.java            # CGLIB 示例
├── ProxyBoundaryDemo.java         # final 边界验证
└── ProxyLabMain.java              # 统一入口
```

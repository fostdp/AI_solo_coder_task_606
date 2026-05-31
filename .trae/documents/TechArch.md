## 1. 架构设计

```mermaid
graph TD
    subgraph "前端层"
        A["React 应用"] --> B["Canvas 渲染引擎"]
        A --> C["参数控制组件"]
        A --> D["数据可视化组件"]
        A --> E["路由管理"]
    end
    
    subgraph "业务逻辑层"
        F["生物传热计算模块"] --> G["Pennes方程求解器"]
        H["功率吸收模型"] --> F
        I["热剂量计算模块"] --> F
        J["得分计算引擎"]
    end
    
    subgraph "数据存储层"
        K["LocalStorage"] --> L["模拟记录存储"]
        K --> M["参数配置存储"]
    end
    
    B --> F
    C --> H
    D --> I
    E --> A
    F --> J
    J --> K
```

## 2. 技术描述

- **前端框架**：React@18 + TypeScript + Vite
- **样式方案**：TailwindCSS@3 + CSS Modules
- **状态管理**：React Hooks (useState/useReducer/useContext)
- **动画引擎**：Canvas 2D API + requestAnimationFrame
- **数据存储**：LocalStorage（前端持久化）
- **构建工具**：Vite@5

## 3. 路由定义

| 路由 | 页面组件 | 功能描述 |
|-------|---------|---------|
| / | SimulationPage | 主模拟页面 - Canvas可视化、参数控制、实时数据 |
| /history | HistoryPage | 历史记录页面 - 模拟记录列表、详情查看 |
| /help | HelpPage | 帮助说明页面 - 游戏规则、原理介绍 |

## 4. 核心数据模型

### 4.1 模拟参数类型

```typescript
interface SimulationParams {
  frequency: number;      // 磁场频率 (kHz) - 范围: 50-500
  concentration: number;  // 纳米颗粒浓度 (mg/mL) - 范围: 0.1-10
}

interface TemperaturePoint {
  x: number;
  y: number;
  temperature: number;
  isTumor: boolean;
  necrotic: boolean;
}

interface SimulationState {
  isRunning: boolean;
  isPaused: boolean;
  timeElapsed: number;    // 秒
  params: SimulationParams;
  temperatureField: TemperaturePoint[][];
  tumorCenterTemp: number;
  maxHealthyTemp: number;
  thermalDose: number;    // CEM43
  tumorNecrosisRate: number;
  healthyDamageRate: number;
  score: number;
}

interface SimulationRecord {
  id: string;
  timestamp: number;
  finalParams: SimulationParams;
  finalScore: number;
  tumorNecrosisRate: number;
  healthyDamageRate: number;
  maxTemperature: number;
  duration: number;
}
```

### 4.2 生物传热模型

**简化Pennes生物传热方程：**
```
ρc ∂T/∂t = k∇²T + ω_b ρ_b c_b (T_a - T) + Q_m + Q_rf
```

**功率吸收模型：**
```
Q_rf = Q0 * (f / f0) * C * exp(-αr)
```
- f: 磁场频率
- C: 纳米颗粒浓度
- r: 到肿瘤中心距离

**热剂量计算（CEM43）：**
```
CEM43 = Σ R^(43-T) * Δt
```
R = 0.5 for T > 43°C, R = 0.25 for T < 43°C

## 5. 核心算法模块

### 5.1 温度场求解器
- 2D网格离散化（60×60网格）
- 显式欧拉法时间积分
- 肿瘤区域参数差异化

### 5.2 Canvas渲染引擎
- 热力图颜色映射（蓝→青→黄→橙→红）
- 肿瘤与正常组织边界绘制
- 坏死区域半透明覆盖
- 温度数值标注

### 5.3 得分计算
```
得分 = 肿瘤灭活权重 * 灭活率 - 组织损伤惩罚 * 损伤率
其中：
- 灭活率 = 肿瘤区域温度>43°C的面积占比
- 损伤率 = 正常组织温度>45°C的面积占比
```

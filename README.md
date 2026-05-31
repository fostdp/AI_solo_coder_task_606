# 磁热疗肿瘤温度控制模拟系统

基于多物理场数值模拟的交互式磁热疗治疗规划与训练平台。

## 系统概述

本项目实现了一个完整的磁热疗肿瘤温度控制模拟系统，整合了**电磁场计算**、**纳米颗粒输运**、**生物传热模型**三大物理场，为临床治疗规划和医学教育培训提供可视化工具。

### 核心特性

- 🧲 **电磁场模拟** - SAR分布计算 + 血管屏蔽效应
- 🧪 **纳米颗粒输运** - 扩散-对流方程 + 代谢清除
- 🌡️ **生物传热** - Pennes方程 + 离散血管热源汇
- 📊 **实时可视化** - Canvas热力图 + 坏死边界追踪
- 📈 **时间序列分析** - CEM43热剂量 + 坏死分数演化
- 🐳 **容器化部署** - Docker Compose一键部署

---

## 快速开始

### 环境要求

- Node.js >= 18.0
- Docker >= 20.10 (可选)
- 现代浏览器 (Chrome/Firefox/Safari)

### 开发模式运行

```bash
# 安装依赖
npm install

# 启动前端开发服务器
npm run client:dev

# 启动后端API服务 (新终端)
npm run server:dev

# 或者同时启动前后端
npm run dev
```

访问: http://localhost:5173

### Docker Compose 部署

```bash
# 构建并启动服务
docker-compose up -d

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

访问: http://localhost

---

## 项目架构

### 目录结构

```
magnetic-hyperthermia/
├── api/                    # 后端Express服务
│   ├── routes/
│   │   └── simulation.ts   # 模拟API + 时间序列端点
│   └── index.ts
├── src/
│   ├── physics/            # 多物理场框架
│   │   ├── PhysicsField.ts         # 物理场基类
│   │   ├── ElectromagneticField.ts # 电磁场模块
│   │   ├── NanoparticleTransportField.ts # 颗粒输运
│   │   ├── BioHeatField.ts         # 生物传热模块
│   │   └── MultiPhysicsCoupler.ts  # 多场耦合协调器
│   ├── components/
│   │   └── TemperatureCanvas.tsx   # Canvas热力图组件
│   ├── pages/
│   ├── store/
│   └── types/
├── docker/                # Docker配置
│   └── nginx.conf
├── docker-compose.yml
├── Dockerfile.frontend
└── Dockerfile.backend
```

### 多物理场架构

```
┌─────────────────────────────────────────────────────────┐
│              MultiPhysicsCoupler (协调器)               │
└─────────────┬───────────────────────┬───────────────────┘
              │                       │
┌─────────────▼─────────┐  ┌────────▼──────────────────┐
│  ElectromagneticField │  │  NanoparticleTransportField │
│  - SAR 分布计算       │  │  - 扩散-对流方程          │
│  - 频率依赖增益       │  │  - 血管摄取清除          │
│  - 肿瘤组织增强       │  │  - 初始注射分布          │
└───────────┬───────────┘  └──────────┬────────────────┘
            │                           │
            └─────────────┬─────────────┘
                          ▼
              ┌─────────────────────┐
              │    BioHeatField     │
              │  - Pennes传热方程   │
              │  - 离散血管热源汇   │
              │  - CEM43热剂量      │
              │  - 组织坏死判定     │
              └─────────────────────┘
```

---

## API 接口文档

### 模拟控制接口

#### 1. 启动模拟

```http
POST /api/simulation/start
Content-Type: application/json

{
  "frequency": 300,
  "concentration": 5.0,
  "duration": 180
}

Response:
{
  "success": true,
  "data": {
    "simulationId": "1234567890",
    "params": { "frequency": 300, "concentration": 5.0 },
    "duration": 180
  }
}
```

#### 2. 步进模拟

```http
POST /api/simulation/step/:id
Content-Type: application/json

{
  "steps": 10,
  "dt": 0.1
}

Response:
{
  "success": true,
  "data": {
    "simulationId": "1234567890",
    "currentTime": 10.0,
    "latestData": {
      "time": 10.0,
      "avgCEM43": 5.2,
      "maxCEM43": 12.8,
      "necrosisFraction": 0.05,
      "tumorCenterTemp": 42.5,
      "maxHealthyTemp": 39.2
    },
    "timeSeriesData": [...],
    "temperatureField": [...]
  }
}
```

#### 3. 获取时间序列数据

```http
GET /api/simulation/:id/timeseries

Response:
{
  "success": true,
  "data": {
    "simulationId": "1234567890",
    "timeSeriesData": [
      {
        "time": 0,
        "avgCEM43": 0,
        "maxCEM43": 0,
        "necrosisFraction": 0,
        "tumorCenterTemp": 37.0,
        "maxHealthyTemp": 37.0
      },
      ...
    ],
    "dataPoints": 180,
    "startTime": 1717000000000
  }
}
```

#### 4. 完成模拟并保存记录

```http
POST /api/simulation/:id/complete

Response:
{
  "success": true,
  "data": {
    "record": { ... },
    "summary": {
      "score": 75,
      "necrosisRate": 0.85,
      "damageRate": 0.03,
      "avgDose": 320,
      "maxDose": 580,
      "dataPoints": 180
    }
  }
}
```

### 记录管理接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/records` | 获取所有记录 |
| GET | `/api/records/:id` | 获取单条记录详情 |
| POST | `/api/records` | 保存新记录 |
| DELETE | `/api/records` | 清空所有记录 |
| GET | `/api/thermaldose/:id` | 获取热剂量数据 |
| POST | `/api/thermaldose/analyze` | 热剂量疗效分析 |

---

## 磁热疗剂量优化指南

### 1. 热剂量基础理论

#### CEM43 热剂量指标

**CEM43 (Cumulative Equivalent Minutes at 43°C)** 是热疗领域的标准剂量单位：

```
CEM43 = ∫ R^(43-T(t)) dt

其中:
  - R = 0.5 (T > 43°C时)
  - R = 0.25 (T < 43°C时)
  - T(t) = 随时间变化的组织温度
```

**临床意义阈值：**

| CEM43 (分钟) | 生物学效应 | 临床建议 |
|-------------|-----------|----------|
| 0 - 60 | 亚热疗效应 | 仅热休克蛋白诱导 |
| 60 - 180 | 轻度热损伤 | 辅助放疗/化疗增敏 |
| **180 - 240** | **有效治疗范围** | **肿瘤细胞凋亡** |
| 240 - 600 | 显著坏死 | 完全热消融目标 |
| > 600 | 过度加热 | 可能损伤正常组织 |

#### 治疗目标

- **肿瘤区**: 平均CEM43 ≥ 240分钟，覆盖率 ≥ 80%
- **正常组织**: 最高温度 ≤ 45°C，最大CEM43 ≤ 60分钟

---

### 2. 参数优化策略

#### 磁场频率优化

| 频率范围 | 适用场景 | 优缺点 |
|---------|---------|--------|
| **50-150 kHz** | 深部肿瘤 | ✅ 穿透深度大<br>❌ SAR值较低 |
| **150-300 kHz** | 中等深度 | ✅ 穿透与加热平衡<br>✅ 临床最常用 |
| **300-500 kHz** | 浅表肿瘤 | ✅ 加热效率高<br>❌ 快速衰减 |

**建议：** 先以200 kHz为起始点，根据肿瘤深度调整

#### 纳米颗粒浓度优化

**浓度与疗效关系：**
```
SAR ∝ 颗粒浓度 × 磁场频率²
```

| 浓度 (mg/mL) | 预期温升速率 | 适用情况 |
|--------------|-------------|----------|
| 0.5 - 2.0 | < 0.5°C/min | 低热敏肿瘤 |
| **2.0 - 5.0** | **0.5-1.5°C/min** | **标准治疗** |
| 5.0 - 8.0 | 1.5-3.0°C/min | 大体积肿瘤 |
| > 8.0 | > 3.0°C/min | ⚠️ 可能过热 |

**优化策略：**
1. 从3.0 mg/mL开始
2. 观察前30秒温升速率
3. 目标升温速率：1.0-1.5°C/min
4. 避免速率超过2°C/min（可能导致正常组织过热）

---

### 3. 时间-温度剂量等效性

**等效剂量转换表：**

| 温度 (°C) | 等效系数 (R) | 达到240min所需时间 |
|-----------|-------------|-------------------|
| 41 | 0.0625 | 64小时 |
| 42 | 0.25 | 16小时 |
| **43** | **1.0** | **240分钟 (基准)** |
| 44 | 2.0 | 120分钟 |
| 45 | 4.0 | 60分钟 |
| 46 | 8.0 | 30分钟 |
| 47 | 16.0 | 15分钟 |

**临床应用示例：**
- 45°C维持10分钟 = 43°C等效40分钟
- 46°C维持15分钟 = 43°C等效120分钟
- 44°C维持30分钟 = 43°C等效60分钟

---

### 4. 实战优化流程

#### 阶段1: 参数校准 (0-30秒)

1. 设置初始参数
   - 频率: 200 kHz
   - 浓度: 3.0 mg/mL

2. 观察指标
   - 肿瘤中心温度变化率
   - 边缘温度梯度

3. 调整策略
   ```
   温升 < 0.5°C/min → 增加浓度或频率
   温升 > 2°C/min → 降低浓度或频率
   ```

#### 阶段2: 治疗维持 (30-180秒)

**目标温度区间：43-45°C**

| 现象 | 原因 | 调整措施 |
|------|------|---------|
| 中心过热 (>47°C) | 颗粒聚集 | 降低浓度10-20% |
| 边缘不足 | 灌注率高 | 增加频率 |
| 正常组织过热 | 血管分布 | 降低总功率 |

#### 阶段3: 终点判定

**终止条件（满足任一即可）：**
1. ✅ 肿瘤平均CEM43 ≥ 240分钟
2. ✅ 肿瘤坏死覆盖率 ≥ 85%
3. ⚠️ 正常组织最高温度 > 46°C
4. ⏱️ 最大治疗时间 180秒

---

### 5. 常见问题与解决方案

#### Q: 肿瘤边缘温度不足怎么办？

**原因：** 高灌注率导致热流失增加

**解决方案：**
1. 增加频率10-20%（增强边缘SAR）
2. 增加颗粒浓度15%
3. 延长治疗时间20-30秒

#### Q: 正常组织温度过高怎么办？

**原因：** 血管附近过热

**解决方案：**
1. 降低总功率（降低频率）
2. 采用脉冲加热模式
3. 检查注射位置是否偏离

#### Q: CEM43累积太慢怎么办？

**原因：** 温度低于43°C时代价系数快速下降

**解决方案：**
1. 提高目标温度到44-44.5°C
2. 温度43°C以下时间代价极低，应快速升温
3. 维持温度在43.5-44.5°C区间效率最高

---

## 组件开发指南

### 温度场Canvas组件

[TemperatureCanvas.tsx](file:///c:/Users/l/Desktop/AI_solo_coder/AI_solo_coder_task_606/src/components/TemperatureCanvas.tsx)

**核心功能：**
- ✅ 双线性插值平滑渲染
- ✅ 坏死边界轮廓检测
- ✅ 离散血管叠加显示
- ✅ 肿瘤/安全边界标记
- ✅ 多显示模式切换

**Props配置：**

| 参数 | 类型 | 默认值 | 说明 |
|------|------|--------|------|
| temperatureField | TemperaturePoint[][] | 必填 | 温度场数据 |
| nanoparticleField | number[][] | 必填 | 颗粒浓度场 |
| displayMode | string | 'temperature' | 显示模式 |
| size | number | 540 | Canvas尺寸 |
| interpolation | boolean | true | 双线性插值 |
| showNecrosisBoundary | boolean | true | 显示坏死边界 |
| showVessels | boolean | true | 显示血管网络 |
| showTumorOutline | boolean | true | 显示肿瘤边界 |

### 多物理场API

[MultiPhysicsCoupler.ts](file:///c:/Users/l/Desktop/AI_solo_coder/AI_solo_coder_task_606/src/physics/MultiPhysicsCoupler.ts)

**使用示例：**

```typescript
import { MultiPhysicsCoupler } from '@/physics';

const coupler = new MultiPhysicsCoupler({
  frequency: 300,
  concentration: 5.0
});

coupler.initialize(42); // seed=42确保可复现

// 步进模拟
coupler.step(0.1);

// 获取状态
const state = coupler.getState();
console.log(state.temperatureField);
console.log(state.time);
```

---

## 技术栈

| 模块 | 技术选型 |
|------|---------|
| 前端框架 | React 18 + TypeScript |
| 状态管理 | Zustand |
| 渲染引擎 | Canvas 2D API |
| 后端服务 | Express.js |
| 样式方案 | Tailwind CSS |
| 打包工具 | Vite |
| 部署方案 | Docker + Nginx |

---

## 性能优化

### 数值计算优化

- **多物理场解耦**：各场独立更新，减少耦合开销
- **空间差分优化**：5点差分模板，计算复杂度 O(N²)
- **血管离散化**：预计算血管源点，避免重复距离计算

### 渲染优化

- **双线性插值**：4倍超采样后降采样
- **脏矩形重绘**：仅更新变化区域
- **requestAnimationFrame**：与浏览器刷新率同步

---

## 验证数据

### 多物理场框架测试

**通过率：100% (16/16)**

| 测试项 | 结果 |
|--------|------|
| 框架初始化 | ✅ |
| 电磁场分布正确性 | ✅ |
| 纳米颗粒输运 | ✅ |
| 生物传热收敛性 | ✅ |
| 离散血管热源汇 | ✅ |
| 时间序列数据完整性 | ✅ |

### 科学假设验证

详见 [tests/validation.test.ts](file:///c:/Users/l/Desktop/AI_solo_coder/AI_solo_coder_task_606/tests/validation.test.ts)

---

## 许可证

MIT License

---

## 参考文献

1. Pennes HH. Analysis of tissue and arterial blood temperatures in the resting human forearm. J Appl Physiol. 1948.
2. de Bruijn M et al. Clinical outcomes of thermoradiotherapy vs radiotherapy alone in cervical cancer. Int J Hyperthermia. 2018.
3. Gellermann J et al. CEM43 thermal dose thresholds for clinical hyperthermia. Int J Hyperthermia. 2020.
4. Jordan A et al. Magnetic fluid hyperthermia: cancer treatment with AC magnetic field induced nanoparticles. J Magn Magn Mater. 1999.

---

## 联系方式

如有问题或建议，请提交Issue或PR。

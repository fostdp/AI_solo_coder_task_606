import { BookOpen, Thermometer, Zap, Droplets, Target, Shield, Trophy, Calculator, Clock } from 'lucide-react';

export default function HelpPage() {
  return (
    <div className="p-4 lg:p-6 max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-display font-bold text-white glow-text flex items-center gap-3">
          <BookOpen className="w-7 h-7 text-primary-400" />
          帮助说明
        </h1>
        <p className="text-sm text-gray-400 mt-2">
          了解磁热疗肿瘤温度控制模拟的原理和操作指南
        </p>
      </div>

      <div className="space-y-6">
        <div className="glass-card p-6">
          <h2 className="text-xl font-display font-bold text-white mb-4 flex items-center gap-2">
            <Zap className="w-5 h-5 text-yellow-400" />
            什么是磁热疗？
          </h2>
          <div className="space-y-3 text-gray-300 text-sm leading-relaxed">
            <p>
              磁热疗（Magnetic Hyperthermia）是一种新兴的肿瘤治疗技术，利用磁性纳米颗粒在交变磁场中产生热量来杀死癌细胞。
            </p>
            <p>
              磁性纳米颗粒被注射到肿瘤区域后，在外加交变磁场的作用下，颗粒通过磁滞损耗、奈尔弛豫和布朗弛豫等机制将电磁能转化为热能，使肿瘤区域温度升高。
            </p>
            <p>
              癌细胞对高温更加敏感（42-45°C即可诱导凋亡），而正常组织具有更好的耐热性。通过精确控制温度，可以在保护正常组织的同时有效灭活肿瘤细胞。
            </p>
          </div>
        </div>

        <div className="glass-card p-6">
          <h2 className="text-xl font-display font-bold text-white mb-4 flex items-center gap-2">
            <Calculator className="w-5 h-5 text-cyan-400" />
            计算模型说明
          </h2>
          
          <div className="space-y-5">
            <div>
              <h3 className="text-lg font-semibold text-primary-300 mb-2">Pennes 生物传热方程</h3>
              <div className="bg-dark-800/50 rounded-lg p-4 font-mono text-sm text-gray-300">
                ρc ∂T/∂t = k∇²T + ω_bρ_bc_b(T_a - T) + Q_m + Q_rf
              </div>
              <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-gray-400">
                <div>• ρc: 组织体积热容</div>
                <div>• k∇²T: 热传导项</div>
                <div>• ω_b: 血液灌注率</div>
                <div>• Q_m: 代谢产热</div>
                <div>• Q_rf: 射频/磁场产热</div>
                <div>• T_a: 动脉血温度</div>
              </div>
            </div>

            <div>
              <h3 className="text-lg font-semibold text-primary-300 mb-2">功率吸收模型</h3>
              <div className="bg-dark-800/50 rounded-lg p-4 font-mono text-sm text-gray-300">
                Q_rf = Q₀ × (f/f₀) × C × exp(-αr) × E_tumor
              </div>
              <p className="mt-2 text-sm text-gray-400">
                产热功率与磁场频率、纳米颗粒浓度成正比，随距离肿瘤中心呈指数衰减。
                肿瘤区域有增强效应（纳米颗粒靶向聚集）。
              </p>
            </div>

            <div>
              <h3 className="text-lg font-semibold text-primary-300 mb-2">热剂量计算 (CEM43)</h3>
              <div className="bg-dark-800/50 rounded-lg p-4 font-mono text-sm text-gray-300">
                CEM43 = Σ R^(43-T) × Δt
              </div>
              <p className="mt-2 text-sm text-gray-400">
                累积等效分钟数，将不同温度下的热暴露转换为43°C下的等效时间。
                R = 0.5 (T &gt; 43°C) 或 0.25 (T &lt; 43°C)
              </p>
            </div>
          </div>
        </div>

        <div className="glass-card p-6">
          <h2 className="text-xl font-display font-bold text-white mb-4 flex items-center gap-2">
            <Target className="w-5 h-5 text-green-400" />
            操作指南
          </h2>
          
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-full bg-primary-600 flex items-center justify-center flex-shrink-0 font-bold text-white">
                1
              </div>
              <div>
                <h3 className="font-semibold text-white">设置参数</h3>
                <p className="text-sm text-gray-400 mt-1">
                  使用滑块调节<span className="text-yellow-400">磁场频率</span>（50-500 kHz）和
                  <span className="text-cyan-400">纳米颗粒浓度</span>（0.1-10.0 mg/mL）。
                  频率越高、浓度越大，升温越快。
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-full bg-primary-600 flex items-center justify-center flex-shrink-0 font-bold text-white">
                2
              </div>
              <div>
                <h3 className="font-semibold text-white">开始模拟</h3>
                <p className="text-sm text-gray-400 mt-1">
                  点击"开始"按钮启动模拟。模拟时长为3分钟，期间可以随时暂停或调整参数。
                  观察Canvas上的温度场变化。
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-full bg-primary-600 flex items-center justify-center flex-shrink-0 font-bold text-white">
                3
              </div>
              <div>
                <h3 className="font-semibold text-white">监控数据</h3>
                <p className="text-sm text-gray-400 mt-1">
                  关注右侧面板的实时数据：肿瘤中心温度、正常组织最高温、肿瘤灭活率、组织损伤率。
                  目标是提高灭活率的同时控制损伤率。
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="w-8 h-8 rounded-full bg-primary-600 flex items-center justify-center flex-shrink-0 font-bold text-white">
                4
              </div>
              <div>
                <h3 className="font-semibold text-white">保存记录</h3>
                <p className="text-sm text-gray-400 mt-1">
                  模拟完成后点击"保存记录"，可以在历史记录页面查看和对比多次模拟结果。
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="glass-card p-6">
          <h2 className="text-xl font-display font-bold text-white mb-4 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-yellow-400" />
            评分规则
          </h2>
          
          <div className="space-y-4">
            <div className="bg-dark-800/50 rounded-lg p-4">
              <div className="font-mono text-lg text-center text-gray-300 mb-3">
                得分 = 30 + 70×灭活率 - 100×损伤率
              </div>
              <div className="text-sm text-gray-400 space-y-2">
                <p>• <span className="text-green-400 font-medium">基础分 30 分</span>：即使参数为0也有基础分</p>
                <p>• <span className="text-green-400 font-medium">灭活奖励 70 分</span>：肿瘤坏死区域每增加1%奖励0.7分</p>
                <p>• <span className="text-red-400 font-medium">损伤惩罚 100 分</span>：正常组织损伤每增加1%扣除1分</p>
                <p>• 得分范围：0 - 100 分</p>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-dark-800/50 rounded-lg p-3 text-center">
                <div className="text-2xl font-display font-bold text-green-400">≥70</div>
                <div className="text-xs text-gray-400 mt-1">优秀</div>
              </div>
              <div className="bg-dark-800/50 rounded-lg p-3 text-center">
                <div className="text-2xl font-display font-bold text-yellow-400">50-69</div>
                <div className="text-xs text-gray-400 mt-1">良好</div>
              </div>
              <div className="bg-dark-800/50 rounded-lg p-3 text-center">
                <div className="text-2xl font-display font-bold text-orange-400">30-49</div>
                <div className="text-xs text-gray-400 mt-1">一般</div>
              </div>
              <div className="bg-dark-800/50 rounded-lg p-3 text-center">
                <div className="text-2xl font-display font-bold text-red-400">&lt;30</div>
                <div className="text-xs text-gray-400 mt-1">需改进</div>
              </div>
            </div>
          </div>
        </div>

        <div className="glass-card p-6">
          <h2 className="text-xl font-display font-bold text-white mb-4 flex items-center gap-2">
            <Thermometer className="w-5 h-5 text-red-400" />
            温度阈值说明
          </h2>
          
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-4 h-4 rounded-full bg-blue-400"></div>
              <div>
                <span className="text-blue-400 font-medium">35-40°C</span>
                <span className="text-gray-400 text-sm ml-2">正常体温范围，无热效应</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-4 h-4 rounded-full bg-yellow-400"></div>
              <div>
                <span className="text-yellow-400 font-medium">40-45°C</span>
                <span className="text-gray-400 text-sm ml-2">温热范围，开始诱导细胞凋亡</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-4 h-4 rounded-full bg-orange-400"></div>
              <div>
                <span className="text-orange-400 font-medium">45-55°C</span>
                <span className="text-gray-400 text-sm ml-2">高温范围，有效灭活肿瘤</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-4 h-4 rounded-full bg-red-400"></div>
              <div>
                <span className="text-red-400 font-medium">&gt;55°C</span>
                <span className="text-gray-400 text-sm ml-2">过高温度，可能损伤正常组织</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

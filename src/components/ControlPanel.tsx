import { Play, Pause, RotateCcw, Zap, Droplets } from 'lucide-react';
import { useSimulationStore } from '@/store/simulationStore';

export default function ControlPanel() {
  const {
    params,
    isRunning,
    isPaused,
    isFinished,
    setFrequency,
    setConcentration,
    startSimulation,
    pauseSimulation,
    resetSimulation,
  } = useSimulationStore();

  return (
    <div className="glass-card p-6 space-y-6">
      <h2 className="text-xl font-display font-bold text-white glow-text flex items-center gap-2">
        <Zap className="w-5 h-5 text-primary-400" />
        参数控制
      </h2>

      <div className="space-y-6">
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <label className="text-sm font-medium text-gray-300 flex items-center gap-2">
              <Zap className="w-4 h-4 text-yellow-400" />
              磁场频率
            </label>
            <span className="text-lg font-display font-bold text-primary-400">
              {params.frequency} <span className="text-sm text-gray-400">kHz</span>
            </span>
          </div>
          <input
            type="range"
            min="50"
            max="500"
            step="10"
            value={params.frequency}
            onChange={(e) => setFrequency(Number(e.target.value))}
            className="w-full"
            disabled={isRunning && !isPaused}
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>50 kHz</span>
            <span>500 kHz</span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <label className="text-sm font-medium text-gray-300 flex items-center gap-2">
              <Droplets className="w-4 h-4 text-cyan-400" />
              纳米颗粒浓度
            </label>
            <span className="text-lg font-display font-bold text-cyan-400">
              {params.concentration.toFixed(1)} <span className="text-sm text-gray-400">mg/mL</span>
            </span>
          </div>
          <input
            type="range"
            min="0.1"
            max="10"
            step="0.1"
            value={params.concentration}
            onChange={(e) => setConcentration(Number(e.target.value))}
            className="w-full"
            disabled={isRunning && !isPaused}
          />
          <div className="flex justify-between text-xs text-gray-500">
            <span>0.1 mg/mL</span>
            <span>10.0 mg/mL</span>
          </div>
        </div>
      </div>

      <div className="pt-4 border-t border-gray-700">
        <div className="flex gap-3">
          {!isRunning || isPaused ? (
            <button
              onClick={startSimulation}
              disabled={isFinished}
              className="btn-primary flex-1 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Play className="w-5 h-5" />
              {isPaused ? '继续' : '开始'}
            </button>
          ) : (
            <button
              onClick={pauseSimulation}
              className="btn-secondary flex-1 flex items-center justify-center gap-2"
            >
              <Pause className="w-5 h-5" />
              暂停
            </button>
          )}
          <button
            onClick={resetSimulation}
            className="btn-secondary px-4"
            title="重置"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="p-4 bg-dark-800/50 rounded-lg border border-primary-500/20">
        <p className="text-xs text-gray-400 leading-relaxed">
          <span className="text-primary-400 font-medium">提示：</span>
          提高频率和浓度会加快升温，但过高的参数可能导致正常组织损伤。
          寻找最佳平衡点以获得最高分！
        </p>
      </div>
    </div>
  );
}

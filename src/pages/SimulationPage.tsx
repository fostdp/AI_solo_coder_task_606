import { useEffect, useRef, useState } from 'react';
import { useSimulationStore } from '@/store/simulationStore';
import TemperatureCanvas from '@/components/TemperatureCanvas';
import ControlPanel from '@/components/ControlPanel';
import DataPanel from '@/components/DataPanel';
import { Thermometer, Droplets, Activity, Flame } from 'lucide-react';

type DisplayMode = 'temperature' | 'nanoparticles' | 'perfusion' | 'thermalDose';

export default function SimulationPage() {
  const { isRunning, isPaused, isFinished, temperatureField, nanoparticleField, stepSimulation } =
    useSimulationStore();
  const animationRef = useRef<number>();
  const lastTimeRef = useRef<number>(0);
  const [displayMode, setDisplayMode] = useState<DisplayMode>('temperature');

  useEffect(() => {
    if (!isRunning || isPaused || isFinished) {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      return;
    }

    const animate = (currentTime: number) => {
      if (currentTime - lastTimeRef.current >= 50) {
        stepSimulation();
        lastTimeRef.current = currentTime;
      }
      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isRunning, isPaused, isFinished, stepSimulation]);

  const displayModes: { mode: DisplayMode; label: string; icon: React.ReactNode }[] = [
    { mode: 'temperature', label: '温度场', icon: <Thermometer className="w-4 h-4" /> },
    { mode: 'nanoparticles', label: '颗粒分布', icon: <Droplets className="w-4 h-4" /> },
    { mode: 'thermalDose', label: '热剂量', icon: <Flame className="w-4 h-4" /> },
    { mode: 'perfusion', label: '灌注率', icon: <Activity className="w-4 h-4" /> },
  ];

  return (
    <div className="p-4 lg:p-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6">
        <div className="lg:col-span-3 order-2 lg:order-1">
          <ControlPanel />
        </div>

        <div className="lg:col-span-6 order-1 lg:order-2 flex flex-col items-center">
          <div className="text-center mb-4">
            <h2 className="text-2xl font-display font-bold text-white mb-1">
              温度场实时模拟
            </h2>
            <p className="text-sm text-gray-400">
              观察肿瘤区域的热分布和组织坏死过程
            </p>
          </div>

          <div className="flex gap-2 mb-4">
            {displayModes.map(({ mode, label, icon }) => (
              <button
                key={mode}
                onClick={() => setDisplayMode(mode)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  displayMode === mode
                    ? 'bg-primary-600 text-white shadow-lg shadow-primary-500/25'
                    : 'bg-dark-700 text-gray-400 hover:text-white hover:bg-dark-600'
                }`}
              >
                {icon}
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          <TemperatureCanvas
            temperatureField={temperatureField}
            nanoparticleField={nanoparticleField}
            isRunning={isRunning && !isPaused}
            size={500}
            displayMode={displayMode}
          />
          <div className="mt-4 flex items-center gap-6 text-xs text-gray-500">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full border-2 border-white/60"></div>
              <span>肿瘤边界</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full border-2 border-dashed border-green-400/80"></div>
              <span>安全边界</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-400/70"></div>
              <span>动脉血管</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-blue-400/60"></div>
              <span>静脉血管</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 order-3">
          <DataPanel />
        </div>
      </div>
    </div>
  );
}

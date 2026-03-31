import { useRef, useEffect, useCallback, useState } from 'react';
import SignaturePad from 'signature_pad';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface SignatureCanvasProps {
  onSignature: (data: string, type: 'drawn' | 'typed') => void;
}

export function SignatureCanvas({ onSignature }: SignatureCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SignaturePad | null>(null);
  const [typedName, setTypedName] = useState('');
  const [activeTab, setActiveTab] = useState<'draw' | 'type'>('draw');

  // Init signature pad
  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = canvas.offsetWidth * ratio;
    canvas.height = canvas.offsetHeight * ratio;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.scale(ratio, ratio);

    padRef.current = new SignaturePad(canvas, {
      backgroundColor: 'rgb(255,255,255)',
      penColor: 'rgb(0,0,0)',
    });

    padRef.current.addEventListener('endStroke', () => {
      if (padRef.current && !padRef.current.isEmpty()) {
        onSignature(padRef.current.toDataURL('image/png'), 'drawn');
      }
    });

    return () => {
      padRef.current?.off();
    };
  }, [onSignature]);

  const handleClear = useCallback(() => {
    padRef.current?.clear();
  }, []);

  const handleTypedChange = (value: string) => {
    setTypedName(value);
    if (value.trim()) {
      onSignature(value.trim(), 'typed');
    }
  };

  return (
    <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'draw' | 'type')}>
      <TabsList className="mb-3">
        <TabsTrigger value="draw">수기 서명</TabsTrigger>
        <TabsTrigger value="type">텍스트 서명</TabsTrigger>
      </TabsList>

      <TabsContent value="draw">
        <div className="border rounded-lg overflow-hidden">
          <canvas
            ref={canvasRef}
            className="w-full h-36 touch-none cursor-crosshair bg-white"
          />
        </div>
        <div className="flex justify-end mt-1">
          <Button type="button" variant="ghost" size="sm" onClick={handleClear} className="text-xs h-7">
            지우기
          </Button>
        </div>
      </TabsContent>

      <TabsContent value="type">
        <div className="space-y-2">
          <Label>이름을 입력하면 서명으로 사용됩니다</Label>
          <Input
            value={typedName}
            onChange={(e) => handleTypedChange(e.target.value)}
            placeholder="서명할 이름 입력"
            className="font-serif text-lg"
          />
          {typedName && (
            <div className="border rounded-lg p-4 bg-white text-center font-serif text-2xl italic">
              {typedName}
            </div>
          )}
        </div>
      </TabsContent>
    </Tabs>
  );
}

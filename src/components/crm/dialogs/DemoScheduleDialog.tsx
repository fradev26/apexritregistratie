import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { PipelineLead } from "../tabs/CrmPipelineTab";

interface Props {
  lead: PipelineLead;
  onClose: () => void;
  onScheduled: (demoDate: string, demoLocation: string) => void;
}

export default function DemoScheduleDialog({ lead, onClose, onScheduled }: Props) {
  const [demoDate, setDemoDate] = useState("");
  const [demoTime, setDemoTime] = useState("10:00");
  const [locationType, setLocationType] = useState("online");
  const [location, setLocation] = useState("");

  const handleSchedule = () => {
    if (!demoDate) return;
    const dateTime = new Date(`${demoDate}T${demoTime}`).toISOString();
    const loc = locationType === "online" ? "Online" : location || "Fysiek";
    onScheduled(dateTime, loc);
  };

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Demo plannen — {lead.company}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label>Datum</Label>
            <Input type="date" value={demoDate} onChange={(e) => setDemoDate(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Tijd</Label>
            <Input type="time" value={demoTime} onChange={(e) => setDemoTime(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Type</Label>
            <Select value={locationType} onValueChange={setLocationType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="online">Online</SelectItem>
                <SelectItem value="fysiek">Fysiek</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {locationType === "fysiek" && (
            <div className="space-y-1">
              <Label>Locatie</Label>
              <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Adres..." />
            </div>
          )}
          <Button onClick={handleSchedule} className="w-full" disabled={!demoDate}>
            Demo inplannen
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

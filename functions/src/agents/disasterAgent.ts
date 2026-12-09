import { z } from 'zod';
import {
  AgentStepOutput,
  DisasterEvent,
  EmergencyRequest,
  VehicleType,
  computePriorityScore,
} from '../shared/domain';
import { runStructuredGemini } from '../geminiClient';

export interface DisasterIntelAnalysis {
  priorityScore: number;
  recommendedVehicleType: VehicleType;
  weatherImpactSummary: string;
  decision: string;
  reasoning: string;
  warnings: string[];
  step: AgentStepOutput;
}

const DisasterAgentSchema = z.object({
  recommendedVehicleType: z.enum([
    '4x4 Relief Truck',
    'Heavy Cargo Truck',
    'Amphibious Support Unit',
    'Medical Rapid Van',
  ]),
  weatherImpactSummary: z.string().min(5),
  decision: z.string().min(5),
  reasoning: z.string().min(10),
  warnings: z.array(z.string()),
});

export async function runDisasterIntelligenceAgent(
  request: EmergencyRequest,
  disaster: DisasterEvent
): Promise<DisasterIntelAnalysis> {
  const startedAt = new Date().toISOString();
  const priorityScore = computePriorityScore(
    request.urgency,
    request.peopleAffected,
    disaster.severity
  );

  const defaultVehicleType: VehicleType =
    disaster.type === 'flood' && disaster.weather.rainfallMmHr >= 60
      ? 'Amphibious Support Unit'
      : request.requiredSupplies.medicines + request.requiredSupplies.first_aid_kits >= 150
      ? 'Medical Rapid Van'
      : '4x4 Relief Truck';

  const fallback = (): z.infer<typeof DisasterAgentSchema> => {
    const warnings = [...disaster.hazardNotes];
    if (disaster.weather.windSpeedKph >= 100) {
      warnings.push(`High wind advisory (${disaster.weather.windSpeedKph} km/h simulated).`);
    }
    if (disaster.weather.visibilityKm < 2.5) {
      warnings.push(`Low visibility (${disaster.weather.visibilityKm} km simulated); convoy lights required.`);
    }

    return {
      recommendedVehicleType: defaultVehicleType,
      weatherImpactSummary: `${disaster.weather.condition}: ${disaster.weather.rainfallMmHr} mm/hr rain, ${disaster.weather.windSpeedKph} km/h wind, ${disaster.weather.visibilityKm} km visibility.`,
      decision: `Priority ${priorityScore}/100 (${request.urgency.toUpperCase()}) — Recommend ${defaultVehicleType}`,
      reasoning: `Analyzed ${disaster.name} (${disaster.severity} severity, ${disaster.riskLevel} risk) affecting ${request.peopleAffected} people at ${request.location.label}. Based on ${disaster.type} hazards and simulated weather data, ${defaultVehicleType} is best suited for safe last-mile access.`,
      warnings,
    };
  };

  const result = await runStructuredGemini({
    systemInstruction:
      'You are Agent 1: Disaster Intelligence Agent in ResQFlow AI. Analyze ONLY the provided disaster report, weather metrics, and emergency request. Never invent live measurements. Return strict JSON matching the requested fields.',
    prompt: JSON.stringify({
      task: 'Assess disaster severity, weather hazard impact, urgency priority, and optimal vehicle class.',
      computedPriorityScore: priorityScore,
      disaster: {
        name: disaster.name,
        type: disaster.type,
        severity: disaster.severity,
        riskLevel: disaster.riskLevel,
        affectedRadiusKm: disaster.affectedRadiusKm,
        weather: disaster.weather,
        hazardNotes: disaster.hazardNotes,
      },
      request: {
        title: request.title,
        location: request.location.label,
        peopleAffected: request.peopleAffected,
        urgency: request.urgency,
        requiredSupplies: request.requiredSupplies,
        notes: request.notes,
      },
      requiredJsonFields: {
        recommendedVehicleType: ['4x4 Relief Truck', 'Heavy Cargo Truck', 'Amphibious Support Unit', 'Medical Rapid Van'],
        weatherImpactSummary: 'short factual summary',
        decision: 'concise headline decision',
        reasoning: '2-3 sentence beginner-friendly explanation grounded in provided numbers',
        warnings: ['array of hazard/weather cautions'],
      },
    }),
    schema: DisasterAgentSchema,
    fallback,
  });

  const completedAt = new Date().toISOString();
  const warnings = [...result.data.warnings];
  if (result.fallbackReason && result.mode === 'rule_based_fallback') {
    warnings.unshift(`Rule-based fallback active (${result.fallbackReason})`);
  }

  return {
    priorityScore,
    recommendedVehicleType: result.data.recommendedVehicleType,
    weatherImpactSummary: result.data.weatherImpactSummary,
    decision: result.data.decision,
    reasoning: result.data.reasoning,
    warnings,
    step: {
      agentId: 'disaster_intelligence',
      agentName: 'Disaster Intelligence Agent',
      role: 'Hazard, Weather & Priority Analysis',
      status: 'completed',
      mode: result.mode,
      task: `Analyze ${disaster.name} (${disaster.dataSource}) and triage ${request.location.label}`,
      decision: result.data.decision,
      reasoning: result.data.reasoning,
      keyMetrics: {
        'Priority Score': `${priorityScore}/100`,
        'Risk Level': disaster.riskLevel.toUpperCase(),
        'Wind / Rain': `${disaster.weather.windSpeedKph} km/h | ${disaster.weather.rainfallMmHr} mm/hr`,
        'Recommended Class': result.data.recommendedVehicleType,
      },
      warnings,
      startedAt,
      completedAt,
    },
  };
}

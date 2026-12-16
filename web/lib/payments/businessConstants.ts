export const BUSINESS_PLANS = {
  business: {
    id: 'business' as const,
    price: 0,
  },
  business_pro: {
    id: 'business_pro' as const,
    price: 9.9,
  },
} as const;

export type BusinessPlanId = keyof typeof BUSINESS_PLANS;

export const BUSINESS_SUBSCRIPTION_DAYS = 30;

export const BUSINESS_PLAN_MONTHLY_CREDITS: Record<
  BusinessPlanId,
  { highlight: number; top: number }
> = {
  business: { highlight: 0, top: 0 },
  business_pro: { highlight: 5, top: 2 },
};

export function isValidBusinessPlan(plan: string): plan is BusinessPlanId {
  return plan in BUSINESS_PLANS;
}

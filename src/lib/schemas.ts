import { z } from "zod";
import { MAX_NOTEBOOKS } from "@/lib/kits";
import { isValidCpf, onlyDigits } from "@/lib/format";

export const cepSchema = z.string().transform(onlyDigits).pipe(z.string().length(8, "CEP inválido"));

const utm = z.string().trim().max(100).optional();

export const createOrderSchema = z.object({
  utm: z.object({ source: utm, medium: utm, campaign: utm, content: utm }).optional(),
  extraPens: z.boolean().optional(),
  kit: z.number().int().min(1).max(MAX_NOTEBOOKS),
  serviceId: z.number().int().positive(),
  customer: z.object({
    name: z.string().trim().min(3).max(120),
    email: z.email().max(200),
    cpf: z.string().transform(onlyDigits).refine(isValidCpf, "CPF inválido"),
    phone: z.string().transform(onlyDigits).pipe(z.string().min(10).max(11)),
  }),
  address: z.object({
    cep: cepSchema,
    street: z.string().trim().min(2).max(200),
    number: z.string().trim().min(1).max(20),
    complement: z.string().trim().max(100).optional(),
    district: z.string().trim().min(1).max(100),
    city: z.string().trim().min(1).max(100),
    state: z.string().trim().length(2).transform((s) => s.toUpperCase()),
  }),
});

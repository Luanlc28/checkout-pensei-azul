import { z } from "zod";
import { isValidCpf, onlyDigits } from "@/lib/format";

export const cepSchema = z.string().transform(onlyDigits).pipe(z.string().length(8, "CEP inválido"));

const utm = z.string().trim().max(100).optional();

export const createOrderSchema = z.object({
  // Assinatura (caminho SVG só com comandos M/Q/L e números): nada de HTML/SVG livre.
  signature: z.string().max(38000).regex(/^[MQL0-9.\s-]*$/).optional(),
  utm: z.object({ source: utm, medium: utm, campaign: utm, content: utm }).optional(),
  kit: z.union([z.literal(1), z.literal(2), z.literal(3)]),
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

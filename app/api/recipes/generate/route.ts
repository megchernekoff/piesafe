import { auth } from '@clerk/nextjs/server'
import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { db } from '@/lib/db'

const anthropic = new Anthropic()

function extractJSON(text: string): string {
  const block = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/)
  if (block) return block[1]
  const obj = text.match(/\{[\s\S]*\}/)
  if (obj) return obj[0]
  return text
}

export async function POST(req: NextRequest) {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { prompt, force } = await req.json()
  if (!prompt) return NextResponse.json({ error: 'Prompt required' }, { status: 400 })

  // Load user preferences so Claude can respect them
  const profileResult = await db.execute({
    sql: 'SELECT dietary_restrictions, dislikes, household_size, toddler_mode FROM profiles WHERE user_id = ?',
    args: [userId],
  })
  const profile = profileResult.rows[0] ?? null
  const dietary: string[] = profile ? JSON.parse((profile.dietary_restrictions as string) || '[]') : []
  const dislikes: string[] = profile ? JSON.parse((profile.dislikes as string) || '[]') : []
  const servings = (profile?.household_size as number) || 2
  const toddlerMode = profile?.toddler_mode === 1

  const message = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2000,
    messages: [{
      role: 'user',
      content: `Create a complete recipe based on this request: "${prompt}"

${dietary.length ? `Dietary restrictions: ${dietary.join(', ')}.` : ''}
${dislikes.length ? `Never use: ${dislikes.join(', ')}.` : ''}
Default to ${servings} servings.
${toddlerMode ? 'Include a toddler_notes field with adaptations for a young child.' : ''}

Return a JSON object:
{
  "title": "Recipe name",
  "description": "One appetising sentence",
  "ingredients": ["amount + ingredient", ...],
  "instructions": ["Step 1.", "Step 2.", ...],
  "prep_time": 15,
  "cook_time": 30,
  "servings": ${servings},
  "tags": ["chicken", "one pot"],
  "toddler_notes": null
}
Use US customary measurements (cups, tablespoons, teaspoons, ounces, pounds, Fahrenheit). Do not use metric.
Tags: 2-4 max. Use only: main protein/ingredient (beef, chicken, pork, fish, pasta, beans, eggs, tofu…), dish type (soup, salad, stew, side dish, main dish, one pot, sheet pan…), or style (vegetarian, vegan, gluten-free, quick, low lift, one skillet, meal prep). Never tag minor ingredients.
Always provide prep_time and cook_time in minutes — estimate based on the recipe, never null.
Return only valid JSON, no markdown.`,
    }],
  })

  let recipe
  try {
    recipe = JSON.parse(extractJSON((message.content[0] as { text: string }).text))
  } catch {
    return NextResponse.json({ error: 'Could not generate a recipe from that prompt.' }, { status: 500 })
  }

  if (!force) {
    const dupe = await db.execute({
      sql: 'SELECT id, title FROM recipes WHERE user_id = ? AND LOWER(title) = LOWER(?)',
      args: [userId, recipe.title],
    })
    if (dupe.rows.length > 0) {
      return NextResponse.json(
        { duplicate: true, existing: { id: dupe.rows[0].id, title: dupe.rows[0].title } },
        { status: 409 }
      )
    }
  }

  await db.execute({
    sql: `INSERT INTO recipes (user_id, title, description, ingredients, instructions, tags, prep_time, cook_time, servings, toddler_notes)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      userId,
      recipe.title,
      recipe.description ?? '',
      JSON.stringify(recipe.ingredients ?? []),
      JSON.stringify(recipe.instructions ?? []),
      JSON.stringify(recipe.tags ?? []),
      recipe.prep_time ?? null,
      recipe.cook_time ?? null,
      recipe.servings ?? servings,
      recipe.toddler_notes ?? null,
    ],
  })

  return NextResponse.json({ success: true, recipe })
}

from typing import List, Dict
import httpx
from openai import AsyncOpenAI
import google.generativeai as genai
from app.core.config import get_settings


class LLMProvider:
    """Configurable LLM and Embedding provider supporting OpenAI and Gemini."""

    def __init__(self) -> None:
        self.settings = get_settings()
        self.provider = self.settings.LLM_PROVIDER.lower()
        if self.provider == "openai" and self.settings.OPENAI_API_KEY:
            self.openai_client = AsyncOpenAI(api_key=self.settings.OPENAI_API_KEY)
        else:
            self.openai_client = None

        if self.provider == "gemini" and self.settings.GEMINI_API_KEY:
            genai.configure(api_key=self.settings.GEMINI_API_KEY)

    async def generate_text(
        self,
        system_prompt: str,
        user_prompt: str,
        history: List[Dict[str, str]] | None = None,
        temperature: float = 0.2,
    ) -> str:
        """Generate a completion from the configured LLM provider."""
        if self.provider == "openai":
            if not self.openai_client:
                raise RuntimeError("OPENAI_API_KEY is not configured.")
            messages: List[Dict[str, str]] = [{"role": "system", "content": system_prompt}]
            if history:
                messages.extend(history[-10:])
            messages.append({"role": "user", "content": user_prompt})
            response = await self.openai_client.chat.completions.create(
                model=self.settings.LLM_MODEL,
                messages=messages,  # type: ignore[arg-type]
                temperature=temperature,
            )
            return response.choices[0].message.content or ""

        if self.provider == "gemini":
            if not self.settings.GEMINI_API_KEY:
                raise RuntimeError("GEMINI_API_KEY is not configured.")
            model = genai.GenerativeModel(
                model_name=self.settings.LLM_MODEL or "gemini-2.0-flash",
                system_instruction=system_prompt,
            )
            full_prompt = user_prompt
            if history:
                hist_text = "\n".join(
                    f"{m['role'].upper()}: {m['content']}" for m in history[-6:]
                )
                full_prompt = f"Conversation history:\n{hist_text}\n\nUser: {user_prompt}"
            response = await model.generate_content_async(full_prompt)
            return response.text or ""

        raise ValueError(f"Unsupported LLM_PROVIDER: {self.provider}")

    async def create_embedding(self, text: str) -> List[float]:
        """Create a 1536-dimensional embedding vector for the given text."""
        cleaned = text.replace("\n", " ").strip()
        if not cleaned:
            return [0.0] * 1536

        if self.provider == "openai" or self.settings.OPENAI_API_KEY:
            client = self.openai_client or AsyncOpenAI(api_key=self.settings.OPENAI_API_KEY)
            resp = await client.embeddings.create(
                model=self.settings.EMBEDDING_MODEL or "text-embedding-3-small",
                input=cleaned[:8000],
            )
            return resp.data[0].embedding

        if self.provider == "gemini" and self.settings.GEMINI_API_KEY:
            result = genai.embed_content(
                model="models/text-embedding-004",
                content=cleaned[:8000],
                output_dimensionality=1536,
            )
            return result["embedding"]

        raise RuntimeError("No embedding provider API key configured.")

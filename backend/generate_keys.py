"""
Run once to generate the RSA-2048 key pair used for license signing.

Usage:
    python generate_keys.py

Output:
    keys/private.pem  — keep secret, never expose via API
    keys/public.pem   — ship inside DataCrypta Docker image for verification
"""
from pathlib import Path
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives import serialization

keys_dir = Path("keys")
keys_dir.mkdir(exist_ok=True)

private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)

# Write private key (PEM, no encryption)
private_pem = private_key.private_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PrivateFormat.TraditionalOpenSSL,
    encryption_algorithm=serialization.NoEncryption(),
)
(keys_dir / "private.pem").write_bytes(private_pem)

# Write public key
public_pem = private_key.public_key().public_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PublicFormat.SubjectPublicKeyInfo,
)
(keys_dir / "public.pem").write_bytes(public_pem)

print("✓ keys/private.pem written")
print("✓ keys/public.pem written")
print()
print("IMPORTANT: Add keys/ to .gitignore — never commit private.pem")

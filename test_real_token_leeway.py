import re
from backend.app import create_app
from flask_jwt_extended import decode_token

content = open('C:/xampp/tmp/sess_pebdb6o30l13gcci710ge00s3i', 'r', encoding='latin1').read()
m = re.search(r'token";s:\d+:"([^"]+)"', content)
token = m.group(1)

app = create_app()
app.config['JWT_LEEWAY'] = 3600
with app.app_context():
    try:
        d = decode_token(token)
        print("SUCCESS with leeway! Identity:", d.get('sub'), "Role:", d.get('role'))
    except Exception as e:
        print("ERROR with leeway:", type(e), e)

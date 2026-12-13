"""Compare PostgreSQL content and binary file hashes without exporting any user data."""
import argparse
import json
import subprocess

SQL="""
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT json_build_object(
 'accounts',(SELECT count(*) FROM auth_user),
 'groups',(SELECT count(*) FROM ccu_group),
 'students',(SELECT count(*) FROM ccu_student),
 'materials',(SELECT count(*) FROM ccu_material),
 'files',(SELECT count(*) FROM ccu_asset),
 'contentBytes',(SELECT sum(octet_length(content)) FROM ccu_asset),
 'catalog',(SELECT md5(row_to_json(c)::text) FROM ccu_catalog c WHERE id=1),
 'authHash',(SELECT md5(string_agg(row_to_json(u)::text,'' ORDER BY id)) FROM auth_user u),
 'groupHash',(SELECT md5(string_agg(row_to_json(g)::text,'' ORDER BY id)) FROM ccu_group g),
 'profileHash',(SELECT md5(string_agg(row_to_json(s)::text,'' ORDER BY id)) FROM ccu_student s),
 'materialsHash',(SELECT md5(string_agg(row_to_json(m)::text,'' ORDER BY id)) FROM ccu_material m),
 'auditHash',(SELECT md5(string_agg(row_to_json(e)::text,'' ORDER BY id)) FROM ccu_auditevent e),
 'filesHash',(SELECT encode(sha256(convert_to(string_agg(id::text||name||purpose||mime||
  coalesce(student_id,'')||material_key||encode(sha256(content),'hex'),'' ORDER BY id),'UTF8')),'hex') FROM ccu_asset)
);
COMMIT;
"""


def snapshot(mode):
    name='ccu-portfolio'+('' if mode=='main' else '-'+mode)
    cid=subprocess.check_output(['docker','ps','-q','--filter','label=com.docker.compose.project='+name,
                                 '--filter','label=com.docker.compose.service=db']).decode().strip()
    assert cid and '\n' not in cid
    return json.loads(subprocess.check_output(['docker','exec','-i',cid,'psql','-qAtX','-U','portfolio',
        '-d','portfolio','-v','ON_ERROR_STOP=1'],input=SQL.encode()))


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('mode',choices=['main','qa','restore'])
    p.add_argument('--compare',choices=['qa','restore','main'])
    args=p.parse_args()
    result=snapshot(args.mode)
    if args.compare:
        other=snapshot(args.compare)
        assert result==other,[key for key in result if result[key]!=other[key]]
        print('All fingerprints match')
    print({k:v for k,v in result.items() if isinstance(v,int)})

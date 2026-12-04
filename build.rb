require 'yaml'
require 'json'
data = YAML.safe_load(File.read(File.join(__dir__, 'content.yaml')))
File.write(File.join(__dir__, 'docs/content.json'), JSON.pretty_generate(data))

source = open("scores.txt", "r")
target = open("passed.txt", "w")
# start
for line in source:
    fields = line.strip().split(",")
    if int(fields[1]) >= 12:
        target.write(line)
    if fields[1] >= 12: #distractor
# end
source.close()
target.close()
